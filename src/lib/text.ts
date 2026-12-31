// Polskie odmiany, daty i podpowiedzi.

import type { Entry, Nudge } from './answers';

const nf = new Intl.NumberFormat('pl-PL');
export const num = (n: number) => nf.format(n);

export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const d = n % 10;
  const t = n % 100;
  return d >= 2 && d <= 4 && (t < 12 || t > 14) ? few : many;
}
export const cardsN = (n: number) => `${num(n)} ${plural(n, 'fiszka', 'fiszki', 'fiszek')}`;
export const wordsN = (n: number) => `${num(n)} ${plural(n, 'słowo', 'słowa', 'słów')}`;
export const daysN = (n: number) => `${num(n)} ${plural(n, 'dzień', 'dni', 'dni')}`;

/** Jak często powtarza się fiszki z danej przegródki (indeks = numer). */
export const EVERY = ['', 'codziennie', 'co 2 dni', 'co 4 dni', 'co tydzień', 'co 2 tygodnie'];

export function inDays(n: number): string {
  if (n <= 0) return 'dziś';
  if (n === 1) return 'jutro';
  if (n === 7) return 'za tydzień';
  if (n === 14) return 'za 2 tygodnie';
  return `za ${daysN(n)}`;
}

export function dayLabel(day: number): string {
  return new Date(day * 864e5).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** Odpowiedź, która nie jest pomyłką, ale nie o to słowo chodzi. */
export function nudgeText(n: Nudge, word: Entry): string {
  const letters = word.en.replace(/[^\p{L}]/gu, '').length;
  const count = word.en.split(' ').length;
  const size = `${count > 1 ? `${wordsN(count)}, ` : ''}${letters} ${plural(letters, 'literę', 'litery', 'liter')}`;
  switch (n.kind) {
    case 'synonym':
      return `„${n.typed}” też pasuje, ale ta fiszka ma inne słowo: na „${word.en[0]}”, ${size}.`;
    case 'homophone':
      return `„${n.typed}” brzmi tak samo, ale tu chodzi o znaczenie: ${word.pl.join(', ')}.`;
    case 'reflexive':
      return n.add ? 'Prawie: dopisz „się”.' : 'Prawie: tu bez „się”.';
  }
}
