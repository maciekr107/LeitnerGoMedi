import assert from 'node:assert/strict';
import test from 'node:test';

import { parseBackup, serialize } from './backup.ts';
import { emptyState } from './leitner.ts';

test('kopia odtwarza cały postęp', () => {
  const s = emptyState();
  s.cards.cat = { box: 3, due: 20, seen: true, ok: 2, bad: 1 };
  s.days[19] = { ok: 5, bad: 1, fresh: 2 };
  s.dealt = { day: 19, count: 20 };
  s.edits.cat = ['kot', 'kocur'];
  s.settings.mode = 'listen';
  s.settings.minutes = 15;
  s.settings.reminders = 3;
  s.unlocked = 4;
  s.skipped = [2, 3];
  s.expert = [101, 304];
  s.trial = 1.7e12;
  s.changedAt = 1.8e12;
  assert.deepEqual(parseBackup(serialize(s)), s);
  // Kopia nie zdradza, czyje to konto, i nikogo do niego nie podłącza.
  const linked = { ...s, link: { user: 'u1', email: 'a@b.pl', rev: 3, dirty: false } };
  assert.ok(!/u1|a@b/.test(serialize(linked)));
  assert.deepEqual(parseBackup(serialize(linked)), s);
});

test('obcy albo uszkodzony plik jest odrzucany, a złe wpisy pomijane', () => {
  assert.throws(() => parseBackup('nie json'));
  assert.throws(() => parseBackup('{"a":1}'));
  assert.throws(() => parseBackup('[]'));
  const dirty = {
    format: 'leitnergomedi-1',
    cards: { cat: { box: 9, due: 1, seen: true, ok: 0, bad: 0 }, dog: 'x', cow: null },
    settings: { mode: 'x', newPerDay: -1, passPercent: 5, minutes: 1.5, reminders: 9 },
    skipped: [0, 'x', -3],
    expert: [3, 'x', 1.5],
    trial: '5',
    changedAt: -1,
    edits: { a: [5], b: [] },
    days: { x: {}, 5: { ok: 'a' } },
  };
  assert.deepEqual(parseBackup(JSON.stringify(dirty)), emptyState());
});
