'use no memo';
import { registerWidgetTaskHandler, requestWidgetUpdate, type WidgetInfo, type WidgetTaskHandlerProps } from 'react-native-android-widget';

import { answer, dayNumber, dealNew, dropUnknown, isDue, isNewcomer, type State } from '@/lib/leitner';
import { dueCount, isBuilt, newRound, nextForWidget, type Round, tapLetter } from '@/lib/letters';
import { setReminders } from '@/lib/notify';
import { planReminders } from '@/lib/reminders';
import { WORDS } from '@/lib/words';
import { loadState, openDb, saveChanges } from '@/store/db';
import { exclusive, liveApp } from '@/store/live';

import { CardWidget, type CardView, BoxWidget } from './views';

/** Nazwy z app.json. */
const CARD = 'Fiszka';
const BOX = 'Pudelko';
/** Tyle widać wynik, zanim wysunie się następna fiszka (ms). */
const SHOW_GOOD = 1600;
const SHOW_BAD = 3500;
/** Dwa szybkie stuknięcia mogą dojść w odwrotnej kolejności: zła litera czeka chwilę na poprzednią. */
const LATE = 500;

type Result = { en: string; good: boolean; to: number };
let round: Round | null = null;
let result: Result | null = null;
/** Postęp z ostatniego rysowania: przy kolejnych literach nic się w nim nie zmienia, więc nie trzeba bazy. */
let drawn: State | null = null;

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Aktualny postęp: z otwartej aplikacji albo prosto z bazy, z dzisiejszą porcją. */
async function current(): Promise<State> {
  const app = liveApp();
  if (app) return app.state();
  const saved = await loadState(await openDb());
  // Kto nie przeszedł jeszcze startu, nie dostaje fiszek od widżetu.
  return isNewcomer(saved) ? saved : dealNew(WORDS, dropUnknown(WORDS, saved), dayNumber());
}

async function record(en: string, known: boolean): Promise<State> {
  const app = liveApp();
  if (app) {
    app.answer(en, known);
    await app.saved();
    return app.state();
  }
  const db = await openDb();
  const saved = await loadState(db);
  const day = dayNumber();
  let next = answer(WORDS, dealNew(WORDS, dropUnknown(WORDS, saved), day), en, known, day);
  if (next.link) next = { ...next, link: { ...next.link, dirty: true } };
  await saveChanges(db, saved, next);
  // Po ostatniej fiszce przypomnienia milkną do jutra.
  if (!dueCount(next, day)) await setReminders(planReminders(next, day, new Date()));
  return next;
}

function cardView(state: State): CardView {
  const day = dayNumber();
  if (isNewcomer(state)) return { kind: 'start' };
  const left = dueCount(state, day);
  const pl = (en: string) => state.edits[en] ?? WORDS.find((w) => w.en === en)?.pl ?? [];
  if (result) return { kind: 'result', ...result, pl: pl(result.en), left, state };
  if (!round || !isDue(state.cards[round.en], day)) {
    const word = nextForWidget(WORDS, state, day);
    round = word && newRound(word.en, day);
  }
  if (!round) return left ? { kind: 'typing', left } : { kind: 'done', left };
  return { kind: 'round', round, pl: pl(round.en), left, state };
}

const both = (draw: (dark: boolean) => React.JSX.Element) => ({ light: draw(false), dark: draw(true) });

async function drawCard(state: State): Promise<void> {
  const view = cardView(state);
  await requestWidgetUpdate({
    widgetName: CARD,
    renderWidget: (info: WidgetInfo) => both((dark) => <CardWidget view={view} info={info} dark={dark} />),
  });
}

/** Rysuje oba widżety od nowa. */
export async function redraw(state: State): Promise<void> {
  drawn = state;
  await drawCard(state);
  const left = isNewcomer(state) ? null : dueCount(state, dayNumber());
  await requestWidgetUpdate({
    widgetName: BOX,
    renderWidget: (info: WidgetInfo) => both((dark) => <BoxWidget left={left} info={info} dark={dark} />),
  });
}

/** Po chwili chowa wynik i wysuwa następną fiszkę, chyba że ktoś już stuknął „Dalej”. */
async function advance(shown: Result, wait: number): Promise<void> {
  await sleep(wait);
  await exclusive(async () => {
    if (result !== shown) return;
    result = null;
    await redraw(await current());
  });
}

async function tapped(data: { en: string; tile: number; used: number[] }, late: boolean): Promise<void> {
  const outcome = await exclusive(async (): Promise<Result | 'late' | null> => {
    // System mógł ubić aplikację w połowie słowa: ułożone litery wracają razem ze stuknięciem.
    if (!round && !result) round = { ...newRound(data.en, dayNumber()), used: data.used };
    if (!round || round.en !== data.en || result) return null;
    const next = tapLetter(round, data.tile);
    if (!next) return null;
    if (next === 'wrong' && !late) return 'late';
    if (next !== 'wrong' && !isBuilt(next)) {
      round = next;
      await drawCard(drawn ?? (await current()));
      return null;
    }
    const good = next !== 'wrong';
    const state = await record(data.en, good);
    round = null;
    result = { en: data.en, good, to: state.cards[data.en]?.box ?? 1 };
    await redraw(state);
    return result;
  });
  if (outcome === 'late') {
    await sleep(LATE);
    await tapped(data, true);
  } else if (outcome) {
    await advance(outcome, outcome.good ? SHOW_GOOD : SHOW_BAD);
  }
}

async function handle({ widgetAction, clickAction, clickActionData }: WidgetTaskHandlerProps): Promise<void> {
  if (widgetAction === 'WIDGET_DELETED') return;
  if (widgetAction === 'WIDGET_CLICK' && clickAction === 'LETTER') {
    return tapped(clickActionData as { en: string; tile: number; used: number[] }, false);
  }
  await exclusive(async () => {
    if (widgetAction === 'WIDGET_CLICK' && clickAction === 'NEXT') result = null;
    await redraw(await current());
  });
}

export function register(): void {
  registerWidgetTaskHandler(handle);
}
