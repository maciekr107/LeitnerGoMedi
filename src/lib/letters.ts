// Układanie słowa z liter w widżecie: czyste reguły, bez Androida i bez ekranu.

import { isDue, type State, todayQueue, type HasEn } from './leitner.ts';

/** Wyższe przegródki sprawdza tylko pisanie w aplikacji, bo układanie z liter jest łatwiejsze. */
const MAX_BOX = 3;
/** Dłuższe słowo nie mieści się na widżecie. Bez spacji, łączników i wielkich liter. */
const FITS = /^[a-z]{2,7}$/;
const DECOYS = 2;
const COMMON = 'etaoinsrhldcum';

export type Round = {
  en: string;
  /** Litery słowa i dwie zmyłki, pomieszane. */
  tiles: string[];
  /** Które kafelki są już ułożone, po kolei. */
  used: number[];
};

/** Następna fiszka dla widżetu; null, gdy żadna z dzisiejszych się nie nadaje. */
export function nextForWidget<W extends HasEn>(words: readonly W[], state: State, today: number): W | null {
  return todayQueue(words, state, today).find((w) => FITS.test(w.en) && state.cards[w.en].box <= MAX_BOX) ?? null;
}

/** Te same litery w tej samej kolejności przez cały dzień, także po ubiciu aplikacji przez system. */
export function newRound(en: string, day: number): Round {
  let seed = day + 1;
  for (const c of en) seed = (seed * 31 + c.charCodeAt(0)) % 2147483647;
  const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
  const tiles = [...en];
  const pool = [...COMMON].filter((c) => !en.includes(c));
  for (let i = 0; i < DECOYS; i++) tiles.push(...pool.splice(random(pool.length), 1));
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return { en, tiles, used: [] };
}

export const isBuilt = (r: Round): boolean => r.used.length === r.en.length;

/** Stuknięcie w literę: runda z kolejną literą, 'wrong' przy złej, a null, gdy kafelek jest już zajęty. */
export function tapLetter(r: Round, tile: number): Round | 'wrong' | null {
  if (isBuilt(r) || r.used.includes(tile) || r.tiles[tile] === undefined) return null;
  return r.tiles[tile] === r.en[r.used.length] ? { ...r, used: [...r.used, tile] } : 'wrong';
}

export const dueCount = (state: State, today: number): number =>
  Object.values(state.cards).filter((c) => isDue(c, today)).length;
