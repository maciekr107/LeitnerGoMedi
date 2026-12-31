// Łączenie postępu z telefonu z postępem na koncie. Czyste reguły, bez sieci i bez ekranu.

import { parseBackup, serialize } from './backup.ts';
import { type Card, INTERVALS, type State } from './leitner.ts';

/** Dzień ostatniej odpowiedzi, odczytany z terminu powtórki; -1, gdy fiszki jeszcze nie pokazano. */
const answeredOn = (c: Card) => (c.seen ? c.due - INTERVALS[c.box as 1] : -1);
/** Nauczona fiszka nie ma terminu i nigdy nie wraca do pudełka, więc zawsze wygrywa. */
const isLearned = (c: Card) => c.box >= INTERVALS.length;

/** Która z dwóch wersji tej samej fiszki jest nowsza. */
function newer(a: Card, b: Card): Card {
  if (isLearned(a) !== isLearned(b)) return isLearned(a) ? a : b;
  const byDay = answeredOn(a) - answeredOn(b);
  if (byDay) return byDay > 0 ? a : b;
  const byCount = a.ok + a.bad - (b.ok + b.bad);
  if (byCount) return byCount > 0 ? a : b;
  // Tego samego dnia raz dobrze, raz źle: bezpieczniej powtórzyć.
  return a.box <= b.box ? a : b;
}

function mergeRecords<T>(a: Record<string, T>, b: Record<string, T>, pick: (x: T, y: T) => T): Record<string, T> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = k in out ? pick(out[k], v) : v;
  return out;
}

/**
 * Łączy postęp z urządzenia i z konta. Przy pierwszym logowaniu na tym urządzeniu (first) wygrywa konto:
 * jego ustawienia, jego porcja na dziś i ta fiszka, która zaszła dalej, żeby nie wracać do zaliczonych.
 */
export function mergeStates(local: State, remote: State, first: boolean): State {
  const remoteWins = first ? remote.settings.minutes > 0 : remote.changedAt > local.changedAt;
  const [older, latest] = remoteWins ? [local, remote] : [remote, local];
  const mine = first
    ? Object.fromEntries(Object.entries(local.cards).filter(([, c]) => c.seen))
    : local.cards;
  const total = (d: { ok: number; bad: number; fresh: number }) => d.ok + d.bad + d.fresh;
  const sameDay = local.dealt.day === remote.dealt.day;
  return {
    settings: latest.settings,
    edits: { ...older.edits, ...latest.edits },
    changedAt: Math.max(local.changedAt, remote.changedAt),
    cards: mergeRecords(mine, remote.cards, first ? (a, b) => (a.box > b.box ? a : a.box < b.box ? b : newer(a, b)) : newer),
    days: mergeRecords(local.days, remote.days, (a, b) => (total(a) >= total(b) ? a : b)),
    dealt: first || remote.dealt.day > local.dealt.day
      ? remote.dealt
      : { day: local.dealt.day, count: sameDay ? Math.max(local.dealt.count, remote.dealt.count) : local.dealt.count },
    unlocked: Math.max(local.unlocked, remote.unlocked),
    skipped: [...new Set([...local.skipped, ...remote.skipped])].sort((a, b) => a - b),
    expert: latest.expert,
    trial: Math.max(local.trial, remote.trial),
    link: local.link,
  };
}

export type Remote = {
  /** Wiersz z konta; bez danych, gdy ma ten sam numer co known. Null, gdy konto jest puste. */
  read: (known: number) => Promise<{ rev: number; data?: unknown } | null>;
  /** Zapisuje jako następny numer po rev (0 = pierwszy zapis). False, gdy ktoś był szybszy. */
  write: (data: unknown, rev: number) => Promise<boolean>;
};
export type Device = {
  state: () => State;
  /** Zmienia stan urządzenia. Postęp i numer zapisu idą razem, więc nigdy się nie rozjadą. */
  commit: (change: (s: State) => State) => void;
};

/** Pobiera nowości z konta, łączy je z postępem na urządzeniu i odsyła wynik, jeśli jest co. */
export async function syncOnce(remote: Remote, device: Device): Promise<void> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const known = device.state().link;
    if (!known) return;
    const found = await remote.read(known.rev);
    if (!found && known.rev) {
      device.commit((s) => ({ ...s, link: { ...known, rev: 0, dirty: true } }));
    } else if (found && found.rev !== known.rev) {
      const data = parseBackup(JSON.stringify(found.data));
      device.commit((s) => ({ ...mergeStates(s, data, !known.rev), link: { ...known, rev: found.rev, dirty: true } }));
    }
    const sent = device.state();
    if (!sent.link || (sent.link.rev && !sent.link.dirty)) return;
    const { rev } = sent.link;
    if (await remote.write(JSON.parse(serialize(sent)), rev)) {
      device.commit((s) => (s.link ? { ...s, link: { ...s.link, rev: rev + 1, dirty: s !== sent } } : s));
      return;
    }
  }
  throw new Error('Konto jest właśnie zapisywane z innego urządzenia.');
}
