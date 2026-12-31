// Metoda Leitnera: czyste reguły, bez ekranu i bez bazy danych.
//
// Źródła: S. Leitner, „So lernt man lernen” (1972); opis algorytmu w niemieckiej Wikipedii
// (hasło „Lernkartei”) i instrukcja wb-web.de. Skrót reguł jest w SPEC.md.

/** Pakiety z głównej drogi mają numery od 1; eksperckie zaczynają się tutaj: dziedzina * 100 + część. */
export const EXPERT_FROM = 100;
/** Fiszka przeszła wszystkie pięć przegródek i wyszła z pudełka. */
export const LEARNED = 6;
/** Co ile dni wraca fiszka z danej przegródki (indeks = numer przegródki). */
export const INTERVALS = [0, 1, 2, 4, 7, 14] as const;
/** Ile innych fiszek dzieli pomyłkę od ponownego pytania w tej samej nauce. */
export const REPEAT_GAP = 4;
/** Test przeskoku: tyle słów z rzędu bez pomyłki otwiera dalszy pakiet. */
export const TRIAL_SIZE = 5;
/** Tyle milisekund czeka się na następną próbę po nieudanym albo przerwanym teście. */
export const TRIAL_WAIT = 36e5;
/** Szacowany czas jednej fiszki; nowa pokazuje się tego samego dnia zwykle dwa razy. */
export const CARD_SECONDS = 8;
const NEW_SHOWS = 2;

export type Mode = 'pl-en' | 'listen' | 'en-pl';
export type Accent = 'en-GB' | 'en-US';
export type Settings = {
  newPerDay: number;
  mode: Mode;
  accent: Accent;
  passPercent: number;
  autoplay: boolean;
  /** Ile minut dziennie na naukę; 0, dopóki nikt nie wybrał. */
  minutes: number;
  /** Ile przypomnień dziennie. */
  reminders: number;
};
/** box: 1-5 albo LEARNED. seen: czy fiszka była już choć raz pokazana. */
export type Card = { box: number; due: number; seen: boolean; ok: number; bad: number };
/** fresh: nowe słowa, których jeszcze nie znałeś; to nauka, a nie pomyłka. */
export type Day = { ok: number; bad: number; fresh: number };
export type State = {
  settings: Settings;
  cards: Record<string, Card>;
  days: Record<number, Day>;
  /** Ile nowych fiszek przypada na dany dzień; pilnuje dziennego limitu. */
  dealt: { day: number; count: number };
  unlocked: number;
  /** Pakiety pominięte testem: nie dają nowych słów. */
  skipped: number[];
  /** Pakiety eksperckie, które uczeń dołożył do nauki. */
  expert: number[];
  /** Kiedy zaczął się ostatni niezaliczony test przeskoku (ms); 0, gdy nic nie blokuje. */
  trial: number;
  edits: Record<string, string[]>;
  /** Ostatnia zmiana ustawień lub tłumaczeń (ms); rozstrzyga przy łączeniu dwóch urządzeń. */
  changedAt: number;
  /** Konto, na którym zapisuje się postęp; null bez logowania. Nie trafia do kopii ani na konto. */
  link: Link | null;
};
/** rev: ostatni zapis na koncie, który to urządzenie zna. dirty: od tamtej pory coś się tu zmieniło. */
export type Link = { user: string; email: string; rev: number; dirty: boolean };
export type HasEn = { en: string; pack: number };

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 20,
  mode: 'pl-en',
  accent: 'en-GB',
  passPercent: 90,
  autoplay: true,
  minutes: 0,
  reminders: 0,
};

export function emptyState(): State {
  return {
    settings: { ...DEFAULT_SETTINGS },
    cards: {},
    days: {},
    dealt: { day: 0, count: 0 },
    unlocked: 1,
    skipped: [],
    expert: [],
    trial: 0,
    edits: {},
    changedAt: 0,
    link: null,
  };
}

/** Numer dnia w czasie lokalnym: powtórki przeskakują o północy użytkownika. */
export function dayNumber(date = new Date()): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5);
}

/** Każda nowa fiszka zaczyna w przegródce 1. */
export function newCard(today: number): Card {
  return { box: 1, due: today, seen: false, ok: 0, bad: 0 };
}

/**
 * Jedyna droga między przegródkami. Znana za pierwszym pokazaniem: dokładnie jedna dalej,
 * a z piątej poza pudełko. Nieznana: z każdej przegródki do pierwszej, na jutro.
 */
export function review(card: Card, known: boolean, today: number): Card {
  if (!known) {
    return { ...card, box: 1, due: today + INTERVALS[1], seen: true, bad: card.bad + (card.seen ? 1 : 0) };
  }
  const box = Math.min(card.box + 1, LEARNED);
  const due = box === LEARNED ? 0 : today + INTERVALS[box];
  return { ...card, box, due, seen: true, ok: card.ok + 1 };
}

export const isDue = (card: Card | undefined, today: number): boolean =>
  card !== undefined && card.box !== LEARNED && card.due <= today;

// --- pakiety ---

const indexes = new WeakMap<readonly HasEn[], Map<number, HasEn[]>>();
/** Słowa według pakietów. Powstaje raz na każdą wersję bazy, bo pytamy o to przy każdej odpowiedzi. */
function byPack<W extends HasEn>(words: readonly W[]): Map<number, W[]> {
  let map = indexes.get(words) as Map<number, W[]> | undefined;
  if (!map) {
    map = new Map();
    for (const w of words) {
      const list = map.get(w.pack);
      if (list) list.push(w);
      else map.set(w.pack, [w]);
    }
    indexes.set(words, map);
  }
  return map;
}

export const isExpert = (pack: number) => pack >= EXPERT_FROM;
/** Ile pakietów ma główna droga. Eksperckie się nie liczą: otwiera się je osobno, w dowolnej kolejności. */
export const packCount = (words: readonly HasEn[]) => Math.max(0, ...[...byPack(words).keys()].filter((p) => !isExpert(p)));
export const packWords = <W extends HasEn>(words: readonly W[], pack: number): W[] => byPack(words).get(pack) ?? [];

export type PackStats = {
  size: number;
  /** [jeszcze poza pudełkiem, przegródki 1-5, nauczone] */
  boxes: number[];
  /** Ile procent słów doszło do przegródki 5 albo już z niej wyszło. */
  percent: number;
};

export function packStats(words: readonly HasEn[], cards: State['cards'], pack: number): PackStats {
  const list = packWords(words, pack);
  const boxes = [0, 0, 0, 0, 0, 0, 0];
  for (const w of list) boxes[cards[w.en]?.box ?? 0]++;
  const done = boxes[5] + boxes[LEARNED];
  return { size: list.length, boxes, percent: list.length ? (done / list.length) * 100 : 0 };
}

/** Ile słów brakuje do zaliczenia pakietu. */
export function missingToPass(s: PackStats, passPercent: number): number {
  return Math.max(0, Math.ceil((s.size * passPercent) / 100) - s.boxes[5] - s.boxes[LEARNED]);
}

/** Najdalszy otwarty pakiet. Raz otwarty nie zamyka się po pomyłce. */
export function unlockedPack(words: readonly HasEn[], state: State): number {
  let pack = state.unlocked;
  while (
    pack < packCount(words) &&
    missingToPass(packStats(words, state.cards, pack), state.settings.passPercent) === 0
  ) {
    pack++;
  }
  return pack;
}

// --- przeskok do dalszego pakietu ---

/** Ile milisekund zostało do następnej próby; 0, gdy można zacząć od razu. */
export function trialWait(trial: number, now: number): number {
  const left = trial + TRIAL_WAIT - now;
  // Początek testu w przyszłości oznacza cofnięty zegar: nie blokujemy na nie wiadomo ile.
  return left > 0 && left <= TRIAL_WAIT ? left : 0;
}

/** Losuje słowa do testu: z ostatniego pakietu przed tym, do którego ktoś chce przeskoczyć. */
export function trialWords<W extends HasEn>(words: readonly W[], pack: number, random = Math.random): W[] {
  const pool = [...packWords(words, pack - 1)];
  const out: W[] = [];
  while (out.length < TRIAL_SIZE && pool.length) {
    out.push(...pool.splice(Math.floor(random() * pool.length), 1));
  }
  return out;
}

/** Otwiera pakiet po zaliczonym teście. Fiszki, które są już w nauce, zostają w swoich przegródkach. */
export function skipTo(words: readonly HasEn[], state: State, pack: number, today: number): State {
  const skipped = [...state.skipped];
  for (let p = state.unlocked; p < pack; p++) if (!skipped.includes(p)) skipped.push(p);
  const next = { ...state, skipped, trial: 0, unlocked: Math.max(state.unlocked, pack) };
  return dealNew(words, withdrawSkipped(words, next), today);
}

/** Zabiera z pudełka nietknięte nowe fiszki; w ich miejsce dealNew może dać inne. */
function withdraw(state: State, picked: (en: string) => boolean): State {
  const kept = Object.entries(state.cards).filter(([en, c]) => c.seen || !picked(en));
  const gone = Object.keys(state.cards).length - kept.length;
  if (!gone) return state;
  const dealt = { ...state.dealt, count: Math.max(0, state.dealt.count - gone) };
  return { ...state, cards: Object.fromEntries(kept), dealt };
}

export function withdrawSkipped(words: readonly HasEn[], state: State): State {
  if (!state.skipped.length) return state;
  const out = new Set(state.skipped.flatMap((p) => packWords(words, p).map((w) => w.en)));
  return withdraw(state, (en) => out.has(en));
}

/** Dokłada pakiet ekspercki do nauki albo go wstrzymuje. Fiszki, które są już w nauce, zostają w pudełku. */
export function toggleExpert(words: readonly HasEn[], state: State, pack: number, today: number): State {
  const on = !state.expert.includes(pack);
  const expert = on ? [...state.expert, pack] : state.expert.filter((p) => p !== pack);
  // Dzisiejsze nietknięte nowe fiszki rozdajemy od razu na nowo, żeby zmianę było widać dziś, a nie jutro.
  return dealNew(words, withdraw({ ...state, expert }, () => true), today);
}

// --- dzienna porcja ---

/** Nowy uczeń: nic jeszcze nie odpowiedział i nie wybrał, ile czasu ma na naukę. */
export const isNewcomer = (state: State): boolean =>
  state.settings.minutes === 0 && Object.values(state.cards).every((c) => !c.seen);

/** Ustala czas nauki i od razu dopasowuje do niego dzisiejszą porcję. */
export function setMinutes(words: readonly HasEn[], state: State, minutes: number, today: number): State {
  const settings = { ...state.settings, minutes, newPerDay: minutes };
  return dealNew(words, withdraw({ ...state, settings }, () => true), today);
}

/**
 * Ile nowych fiszek zmieści się dziś w wybranym czasie. Powtórki mają pierwszeństwo, więc na początku
 * nowych jest dużo, a gdy powtórek przybywa, nowych ubywa.
 */
export function newLimit(state: State, today: number): number {
  const { minutes, newPerDay } = state.settings;
  if (!minutes) return newPerDay;
  let waiting = 0;
  let reviews = 0;
  for (const c of Object.values(state.cards)) {
    if (!c.seen) waiting++;
    else if (isDue(c, today)) reviews++;
  }
  // Do powtórek na dziś wliczają się też te już zrobione, żeby porcja nie rosła w ciągu dnia.
  const day = state.days[today];
  if (day) reviews += Math.max(0, day.ok + day.bad + day.fresh - (state.dealt.count - waiting));
  const room = (minutes * 60) / CARD_SECONDS - reviews;
  return Math.min(newPerDay, Math.max(0, Math.floor(room / NEW_SHOWS)));
}

/** Kolejne słowa z podanych pakietów, których nie ma jeszcze w pudełku. */
function* unseen(words: readonly HasEn[], state: State, packs: readonly number[]): Generator<string, undefined> {
  for (const pack of packs) for (const w of packWords(words, pack)) if (!state.cards[w.en]) yield w.en;
  return undefined;
}

/**
 * Dokłada do przegródki 1 dzisiejszą porcję nowych fiszek: po kolei z głównej drogi, a gdy uczeń
 * włączył pakiety eksperckie, na zmianę z głównej drogi i z każdego z nich.
 * Nietknięte nowe z poprzednich dni wliczają się do porcji, więc po przerwie nie ma zaległości.
 */
export function dealNew(words: readonly HasEn[], state: State, today: number): State {
  let { dealt } = state;
  if (dealt.day !== today) {
    const waiting = Object.values(state.cards).filter((c) => !c.seen).length;
    dealt = { day: today, count: waiting };
  }
  const room = newLimit({ ...state, dealt }, today) - dealt.count;
  const fresh: string[] = [];
  if (room > 0) {
    const main: number[] = [];
    for (let pack = 1; pack <= state.unlocked; pack++) if (!state.skipped.includes(pack)) main.push(pack);
    let sources = [main, ...state.expert.map((p) => [p])].map((packs) => unseen(words, state, packs));
    while (sources.length && fresh.length < room) {
      sources = sources.filter((source) => {
        if (fresh.length >= room) return false;
        const { value } = source.next();
        if (value) fresh.push(value);
        return value !== undefined;
      });
    }
  }
  if (!fresh.length && dealt === state.dealt) return state;
  const cards = { ...state.cards };
  for (const en of fresh) cards[en] = newCard(today);
  return { ...state, cards, dealt: { day: today, count: dealt.count + fresh.length } };
}

/** Po zmianie bazy słowo mogło z niej wypaść; jego fiszka nie może wiecznie czekać w pudełku. */
export function dropUnknown(words: readonly HasEn[], state: State): State {
  const known = new Set(words.map((w) => w.en));
  const kept = Object.entries(state.cards).filter(([en]) => known.has(en));
  if (kept.length === Object.keys(state.cards).length) return state;
  return { ...state, cards: Object.fromEntries(kept) };
}

/** Fiszki na dziś: powtórki od najbardziej zaległych, a nowe równo między nimi. */
export function todayQueue<W extends HasEn>(words: readonly W[], state: State, today: number): W[] {
  const due = words.filter((w) => isDue(state.cards[w.en], today));
  const fresh = due.filter((w) => !state.cards[w.en].seen);
  const old = due
    .filter((w) => state.cards[w.en].seen)
    .sort((a, b) => {
      const x = state.cards[a.en];
      const y = state.cards[b.en];
      return x.due - y.due || x.box - y.box;
    });
  if (!old.length || !fresh.length) return [...old, ...fresh];
  const out: W[] = [];
  const total = due.length;
  let f = 0;
  let o = 0;
  for (let i = 0; i < total; i++) {
    // Nowa wchodzi wtedy, gdy udział nowych zostaje w tyle za resztą kolejki.
    if (o >= old.length || (f < fresh.length && (f + 1) / fresh.length <= (i + 1) / total)) {
      out.push(fresh[f++]);
    } else {
      out.push(old[o++]);
    }
  }
  return out;
}

/** Wkłada fiszkę z powrotem do kolejki, kilka miejsc dalej. */
export function requeue<T>(queue: readonly T[], item: T, gap = REPEAT_GAP): T[] {
  const at = Math.min(gap, queue.length);
  return [...queue.slice(0, at), item, ...queue.slice(at)];
}

// --- odpowiedź ---

/** Zapisuje odpowiedź na pierwsze dzisiejsze pokazanie fiszki. */
export function answer(
  words: readonly HasEn[],
  state: State,
  en: string,
  known: boolean,
  today: number,
): State {
  const card = state.cards[en];
  if (!isDue(card, today)) return state;
  const day = state.days[today] ?? { ok: 0, bad: 0, fresh: 0 };
  const field = known ? 'ok' : card.seen ? 'bad' : 'fresh';
  const next: State = {
    ...state,
    cards: { ...state.cards, [en]: review(card, known, today) },
    days: { ...state.days, [today]: { ...day, [field]: day[field] + 1 } },
  };
  return { ...next, unlocked: unlockedPack(words, next) };
}

// --- statystyki ---

/** Dni nauki z rzędu. Dzisiejszy brak nie przerywa serii, bo dzień jeszcze trwa. */
export function streak(days: State['days'], today: number): number {
  const active = (d: number) => days[d] !== undefined && days[d].ok + days[d].bad + days[d].fresh > 0;
  let d = active(today) ? today : today - 1;
  let n = 0;
  while (active(d)) {
    n++;
    d--;
  }
  return n;
}

/** Ile fiszek z każdej przegródki jest na dziś i ile leży w niej razem. */
export function boxCounts(cards: State['cards'], today: number) {
  const all = [0, 0, 0, 0, 0, 0, 0];
  const due = [0, 0, 0, 0, 0, 0, 0];
  for (const c of Object.values(cards)) {
    all[c.box]++;
    if (isDue(c, today)) due[c.box]++;
  }
  return { all, due };
}

/** Za ile dni wypada najbliższa powtórka; null, gdy w pudełku nic nie ma. */
export function nextReviewIn(cards: State['cards'], today: number): number | null {
  let min = Infinity;
  for (const c of Object.values(cards)) if (c.box !== LEARNED) min = Math.min(min, c.due);
  return Number.isFinite(min) ? Math.max(0, min - today) : null;
}
