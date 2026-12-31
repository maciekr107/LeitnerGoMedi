import assert from 'node:assert/strict';
import test from 'node:test';

import { emptyState, newCard, type State } from './leitner.ts';
import { dueCount, isBuilt, newRound, nextForWidget, tapLetter } from './letters.ts';

const words = ['international', 'ice cream', 'I', 'house', 'have'].map((en) => ({ en, pack: 1 }));
const state = (cards: State['cards']): State => ({ ...emptyState(), cards });

test('widżet bierze tylko krótkie słowa na dziś z przegródek 1-3', () => {
  const all = state(Object.fromEntries(words.map((w) => [w.en, newCard(5)])));
  assert.equal(nextForWidget(words, all, 5)?.en, 'house');
  const seen = (box: number, due: number) => ({ ...newCard(due), box, seen: true });
  assert.equal(nextForWidget(words, state({ house: seen(4, 5), have: seen(3, 5) }), 5)?.en, 'have');
  assert.equal(nextForWidget(words, state({ house: seen(4, 5), have: seen(3, 6) }), 5), null);
  assert.equal(dueCount(all, 5), 5);
});

test('kafelki to litery słowa i dwie zmyłki, takie same przez cały dzień', () => {
  for (const en of ['go', 'have', 'letter', 'quickly']) {
    const r = newRound(en, 20000);
    assert.deepEqual(newRound(en, 20000), r);
    assert.equal(r.tiles.length, en.length + 2);
    const rest = [...r.tiles];
    for (const c of en) rest.splice(rest.indexOf(c), 1);
    assert.ok(rest.length === 2 && rest[0] !== rest[1] && rest.every((c) => !en.includes(c)), `${en}: ${rest}`);
  }
});

test('słowo układa się po kolei, a z dwóch takich samych liter pasuje każda', () => {
  let r = newRound('letter', 1);
  for (const c of 'letter') {
    const tile = r.tiles.findLastIndex((x, i) => x === c && !r.used.includes(i));
    const next = tapLetter(r, tile);
    assert.ok(next && next !== 'wrong');
    assert.equal(tapLetter(next, tile), null);
    r = next;
  }
  assert.ok(isBuilt(r));
});

test('litera nie po kolei i zmyłka to pomyłka, a kafelek spoza rundy nic nie robi', () => {
  const r = newRound('have', 1);
  assert.equal(tapLetter(r, r.tiles.indexOf('v')), 'wrong');
  assert.equal(tapLetter(r, r.tiles.findIndex((c) => !'have'.includes(c))), 'wrong');
  assert.equal(tapLetter(r, 99), null);
});
