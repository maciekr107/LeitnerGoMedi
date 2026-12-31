import type { Entry } from './answers';
import type { Accent } from './leitner';

type Row = [string, string[], string, string, string, string];

export type Word = Entry & {
  /** Tłumaczenia z bazy, bez poprawek użytkownika. */
  base: string[];
  pos: string;
  ipa: string;
  ipaUS: string;
  /** Krótkie objaśnienie po angielsku. */
  gloss: string;
  /** Numer pakietu z listy PACKS. */
  pack: number;
};
export type Pack = { id: number; title: string; lead: string; words: Row[] };
/** Dziedzina poziomu eksperckiego i jej pakiety. */
export type Field = { title: string; lead: string; packs: number[] };

// require zamiast import: TypeScript nie musi wtedy wyprowadzać typu z tysięcy wierszy.
const data: { packs: Pack[]; fields: Field[] } = require('../data/words.json');

export const FIELDS = data.fields;
export const PACKS = new Map(data.packs.map((p) => [p.id, { title: p.title, lead: p.lead }]));
export const WORDS: Word[] = data.packs.flatMap((p) =>
  p.words.map(([en, pl, pos, ipa, ipaUS, gloss]) => ({ en, pl, base: pl, pos, ipa, ipaUS, gloss, pack: p.id })),
);

export function withEdits(edits: Record<string, string[]>): Word[] {
  if (!Object.keys(edits).length) return WORDS;
  return WORDS.map((w) => (edits[w.en] ? { ...w, pl: edits[w.en] } : w));
}

export const ipaOf = (w: Word, accent: Accent) => (accent === 'en-US' && w.ipaUS ? w.ipaUS : w.ipa);
