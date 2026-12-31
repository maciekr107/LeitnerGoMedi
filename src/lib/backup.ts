// Kopia postępu w pliku JSON. Wczytany plik może być czymkolwiek, więc każdą wartość sprawdzamy.

import { emptyState, EXPERT_FROM, LEARNED, type State } from './leitner.ts';

const FORMAT = 'leitnergomedi-1';

export const serialize = (state: State): string => JSON.stringify({ format: FORMAT, ...state, link: undefined });

const isInt = (n: unknown, min: number, max: number): n is number =>
  Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const okKey = (k: string) => k.length <= 60 && k !== '__proto__';

/** Zwraca bezpieczny stan albo rzuca błąd, gdy to nie jest kopia z LeitnerGoMedi. */
export function parseBackup(text: string): State {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Tego pliku nie da się odczytać. Wybierz kopię zrobioną w LeitnerGoMedi.');
  }
  if (!isObject(data) || data.format !== FORMAT || !isObject(data.cards)) {
    throw new Error('To nie jest kopia z LeitnerGoMedi.');
  }
  const out = emptyState();
  const s = isObject(data.settings) ? data.settings : {};
  if (isInt(s.newPerDay, 0, 500)) out.settings.newPerDay = s.newPerDay;
  if (s.mode === 'pl-en' || s.mode === 'listen' || s.mode === 'en-pl') out.settings.mode = s.mode;
  if (s.accent === 'en-GB' || s.accent === 'en-US') out.settings.accent = s.accent;
  if (isInt(s.passPercent, 50, 100)) out.settings.passPercent = s.passPercent;
  if (typeof s.autoplay === 'boolean') out.settings.autoplay = s.autoplay;
  if (isInt(s.minutes, 0, 240)) out.settings.minutes = s.minutes;
  if (isInt(s.reminders, 0, 4)) out.settings.reminders = s.reminders;
  if (isInt(data.unlocked, 1, 1000)) out.unlocked = data.unlocked;
  if (Array.isArray(data.skipped)) {
    out.skipped = [...new Set(data.skipped.filter((p): p is number => isInt(p, 1, 1000)))];
  }
  if (Array.isArray(data.expert)) {
    out.expert = [...new Set(data.expert.filter((p): p is number => isInt(p, EXPERT_FROM, 9999)))];
  }
  if (isInt(data.trial, 0, 1e14)) out.trial = data.trial;
  if (isInt(data.changedAt, 0, 1e14)) out.changedAt = data.changedAt;
  if (isObject(data.dealt) && isInt(data.dealt.day, 0, 1e6) && isInt(data.dealt.count, 0, 1e5)) {
    out.dealt = { day: data.dealt.day, count: data.dealt.count };
  }
  for (const [k, c] of Object.entries(data.cards)) {
    if (
      okKey(k) && isObject(c) && isInt(c.box, 1, LEARNED) && isInt(c.due, 0, 1e6) &&
      typeof c.seen === 'boolean' && isInt(c.ok, 0, 1e6) && isInt(c.bad, 0, 1e6)
    ) {
      out.cards[k] = { box: c.box, due: c.due, seen: c.seen, ok: c.ok, bad: c.bad };
    }
  }
  for (const [k, d] of Object.entries(isObject(data.days) ? data.days : {})) {
    if (/^\d{1,6}$/.test(k) && isObject(d) && isInt(d.ok, 0, 1e6) && isInt(d.bad, 0, 1e6) && isInt(d.fresh, 0, 1e6)) {
      out.days[Number(k)] = { ok: d.ok, bad: d.bad, fresh: d.fresh };
    }
  }
  for (const [k, pl] of Object.entries(isObject(data.edits) ? data.edits : {})) {
    if (
      okKey(k) && Array.isArray(pl) && pl.length > 0 && pl.length <= 10 &&
      pl.every((x) => typeof x === 'string' && x !== '' && x.length <= 80)
    ) {
      out.edits[k] = [...pl];
    }
  }
  return out;
}
