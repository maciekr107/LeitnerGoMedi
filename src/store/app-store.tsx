import type { SQLiteDatabase } from 'expo-sqlite';
import {
  createContext, type PropsWithChildren, use, useCallback, useEffect, useMemo, useRef, useState,
} from 'react';
import { AppState } from 'react-native';

import {
  answer as answerCard, dayNumber, dealNew, dropUnknown, isDue, setMinutes, type Settings, skipTo, type State, toggleExpert,
  unlockedPack, withdrawSkipped,
} from '@/lib/leitner';
import { setReminders } from '@/lib/notify';
import { planReminders } from '@/lib/reminders';
import { withEdits, type Word, WORDS } from '@/lib/words';
import { loadState, openDb, saveChanges } from '@/store/db';
import { exclusive, setLiveApp } from '@/store/live';
import { refreshWidgets } from '@/widgets';

type App = {
  state: State;
  /** Najnowszy stan, także zanim React zdąży go narysować. */
  current: () => State;
  today: number;
  words: Word[];
  /** Prawda, gdy ostatni zapis się nie udał. */
  saveFailed: boolean;
  /** Pierwsza dzisiejsza odpowiedź na fiszkę; przenosi ją między przegródkami. */
  answer: (en: string, known: boolean) => void;
  /** Uczeń ma rację: liczy odpowiedź jako dobrą, od stanu sprzed pomyłki. */
  acceptAnyway: (before: State, en: string) => void;
  changeSettings: (patch: Partial<Settings>) => void;
  /** Czas na naukę dziennie; dopasowuje do niego dzisiejszą porcję. */
  changeMinutes: (minutes: number) => void;
  editWord: (en: string, pl: string[] | null) => void;
  /** Start testu przeskoku. Od razu blokuje następny, więc wyjście w trakcie liczy się jak pomyłka. */
  startTrial: () => void;
  passTrial: (pack: number) => void;
  /** Pominięty pakiet wraca do nauki. */
  resumePack: (pack: number) => void;
  /** Dokłada pakiet ekspercki do nauki albo go wstrzymuje. */
  switchExpert: (pack: number) => void;
  /** Podmienia cały postęp: kopia z pliku albo dane z konta. */
  restore: (change: (current: State) => State) => void;
};

const Context = createContext<App | null>(null);

export function useApp(): App {
  const app = use(Context);
  if (!app) throw new Error('useApp działa tylko wewnątrz AppProvider');
  return app;
}

type Props = PropsWithChildren<{ onReady: () => void; failure: (message: string) => React.ReactNode }>;

export function AppProvider({ children, onReady, failure }: Props) {
  const [state, setState] = useState<State | null>(null);
  const [today, setToday] = useState(() => dayNumber());
  const [error, setError] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const db = useRef<SQLiteDatabase | null>(null);
  // Najnowszy stan poza Reactem: szybkie odpowiedzi jedna po drugiej nie nadpisują się nawzajem.
  const latest = useRef<State | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());
  // Co na pewno jest w bazie: po nieudanym zapisie następny nadrabia całą różnicę.
  const stored = useRef<State | null>(null);

  const commit = useCallback((change: (s: State) => State) => {
    const prev = latest.current;
    if (!prev) return;
    let next = change(prev);
    if (next === prev) return;
    // Każda zmiana poza samym powiązaniem z kontem czeka na wysłanie.
    if (next.link && next.link === prev.link) next = { ...next, link: { ...next.link, dirty: true } };
    latest.current = next;
    setState(next);
    saving.current = saving.current
      .then(() => saveChanges(db.current!, stored.current!, next))
      .then(
        () => {
          stored.current = next;
          setSaveFailed(false);
        },
        () => setSaveFailed(true),
      );
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await exclusive(async () => {
          db.current = await openDb();
          const loaded = await loadState(db.current);
          if (!active) return;
          latest.current = loaded;
          stored.current = loaded;
          setState(loaded);
          commit((s) => dealNew(WORDS, dropUnknown(WORDS, s), dayNumber()));
          setLiveApp({
            state: () => latest.current!,
            answer: (en, known) => commit((s) => answerCard(WORDS, s, en, known, dayNumber())),
            saved: () => saving.current,
          });
        });
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) onReady();
      }
    })();
    return () => {
      active = false;
      setLiveApp(null);
      exclusive(() => saving.current);
    };
  }, [commit, onReady]);

  // Widżety pokazują to samo co aplikacja, gdy tylko ktoś z niej wyjdzie.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' && latest.current) refreshWidgets(latest.current);
    });
    return () => sub.remove();
  }, []);

  // Nowy dzień: po północy i po powrocie do aplikacji dochodzi świeża porcja.
  useEffect(() => {
    const refresh = () => {
      const now = dayNumber();
      setToday(now);
      commit((s) => dealNew(WORDS, s, now));
    };
    const midnight = new Date();
    midnight.setHours(24, 0, 1, 0);
    const timer = setTimeout(refresh, midnight.getTime() - Date.now());
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [commit, today]);

  const actions = useMemo(
    () => ({
      current: () => latest.current!,
      answer: (en: string, known: boolean) =>
        commit((s) => answerCard(WORDS, s, en, known, dayNumber())),
      acceptAnyway: (before: State, en: string) =>
        commit((s) => {
          // Cofa tylko tę jedną fiszkę: w międzyczasie mógł dojść postęp z konta.
          const day = dayNumber();
          const days = { ...s.days, [day]: before.days[day] ?? { ok: 0, bad: 0, fresh: 0 } };
          return answerCard(WORDS, { ...s, days, cards: { ...s.cards, [en]: before.cards[en] } }, en, true, day);
        }),
      changeSettings: (patch: Partial<Settings>) =>
        commit((s) => {
          const next = { ...s, settings: { ...s.settings, ...patch }, changedAt: Date.now() };
          return dealNew(WORDS, { ...next, unlocked: unlockedPack(WORDS, next) }, dayNumber());
        }),
      changeMinutes: (minutes: number) =>
        commit((s) => setMinutes(WORDS, { ...s, changedAt: Date.now() }, minutes, dayNumber())),
      editWord: (en: string, pl: string[] | null) =>
        commit((s) => {
          const edits = { ...s.edits };
          if (pl) edits[en] = pl;
          else delete edits[en];
          return { ...s, edits, changedAt: Date.now() };
        }),
      startTrial: () => commit((s) => ({ ...s, trial: Date.now() })),
      passTrial: (pack: number) => commit((s) => skipTo(WORDS, s, pack, dayNumber())),
      resumePack: (pack: number) =>
        commit((s) => dealNew(WORDS, { ...s, skipped: s.skipped.filter((p) => p !== pack) }, dayNumber())),
      switchExpert: (pack: number) => commit((s) => toggleExpert(WORDS, { ...s, changedAt: Date.now() }, pack, dayNumber())),
      restore: (change: (current: State) => State) =>
        commit((s) => dealNew(WORDS, withdrawSkipped(WORDS, dropUnknown(WORDS, change(s))), dayNumber())),
    }),
    [commit],
  );

  // Plan przypomnień zależy tylko od ustawień, dnia i tego, czy coś jeszcze zostało na dziś.
  const settings = state?.settings;
  const left = state !== null && Object.values(state.cards).some((c) => isDue(c, today));
  useEffect(() => {
    if (settings) setReminders(planReminders(latest.current!, today, new Date()));
  }, [settings, today, left]);

  const edits = state?.edits;
  const words = useMemo(() => withEdits(edits ?? {}), [edits]);

  if (error) return failure(error);
  if (!state) return null;
  return <Context value={{ state, today, words, saveFailed, ...actions }}>{children}</Context>;
}
