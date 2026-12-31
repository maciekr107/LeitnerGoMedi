import assert from 'node:assert/strict';
import test from 'node:test';

import { type Card, emptyState, LEARNED, newCard, review, type State } from './leitner.ts';
import { mergeStates, type Remote, syncOnce } from './sync.ts';

const card = (box: number, due: number, ok = 1, bad = 0): Card => ({ box, due, seen: true, ok, bad });
const state = (patch: Partial<State>): State => ({ ...emptyState(), ...patch });
const plan = (minutes: number) => ({ ...emptyState().settings, minutes, newPerDay: minutes });

test('ta sama fiszka na dwóch urządzeniach: liczy się późniejsza odpowiedź, także pomyłka', () => {
  const old = card(4, 107); // odpowiedź dnia 100
  const failed = review(old, false, 107);
  assert.deepEqual(mergeStates(state({ cards: { a: old } }), state({ cards: { a: failed } }), false).cards.a, failed);
  assert.deepEqual(mergeStates(state({ cards: { a: failed } }), state({ cards: { a: old } }), false).cards.a, failed);
});

test('nauczona wygrywa z każdą, pokazana z niepokazaną, a z dwóch tego samego dnia ta bliżej początku', () => {
  const pick = (a: Card, b: Card) => [
    mergeStates(state({ cards: { a } }), state({ cards: { a: b } }), false).cards.a,
    mergeStates(state({ cards: { a: b } }), state({ cards: { a } }), false).cards.a,
  ];
  const learned = { ...card(LEARNED, 0, 5) };
  assert.deepEqual(pick(learned, card(2, 200)), [learned, learned]);
  assert.deepEqual(pick(newCard(300), card(2, 10)), [card(2, 10), card(2, 10)]);
  const known = review(card(2, 100), true, 100);
  const failed = review(card(2, 100), false, 100);
  assert.deepEqual(pick(known, failed), [failed, failed]);
});

test('pierwsze logowanie: konto wygrywa, a zaliczone etapy nie wracają', () => {
  const local = state({
    cards: { the: card(2, 300), be: newCard(298), cat: card(3, 300) },
    settings: plan(30), changedAt: 9e12, dealt: { day: 298, count: 20 },
  });
  const remote = state({
    cards: { the: card(5, 290), dog: card(LEARNED, 0) },
    settings: plan(10), changedAt: 1, unlocked: 4, skipped: [2], dealt: { day: 290, count: 10 },
  });
  const m = mergeStates(local, remote, true);
  assert.deepEqual(Object.keys(m.cards).sort(), ['cat', 'dog', 'the']);
  assert.equal(m.cards.the.box, 5);
  assert.deepEqual([m.settings.minutes, m.unlocked, m.skipped, m.dealt.day], [10, 4, [2], 290]);
  // Konto, na którym nikt nie wybrał czasu, nie kasuje wyboru z telefonu.
  assert.equal(mergeStates(local, emptyState(), true).settings.minutes, 30);
});

test('później ustawienia i tłumaczenia bierze z ostatniej zmiany, a dni nauki nie dublują się', () => {
  const a = state({ settings: plan(5), changedAt: 10, edits: { x: ['a'], y: ['b'] }, days: { 1: { ok: 5, bad: 0, fresh: 0 } } });
  const b = state({ settings: plan(20), changedAt: 20, edits: { x: ['c'] }, days: { 1: { ok: 3, bad: 1, fresh: 0 }, 2: { ok: 1, bad: 0, fresh: 0 } } });
  for (const m of [mergeStates(a, b, false), mergeStates(b, a, false)]) {
    assert.equal(m.settings.minutes, 20);
    assert.deepEqual(m.edits, { x: ['c'], y: ['b'] });
    assert.deepEqual(m.days, { 1: { ok: 5, bad: 0, fresh: 0 }, 2: { ok: 1, bad: 0, fresh: 0 } });
  }
});

/** Konto w pamięci, z tą samą regułą zapisu co baza: numer musi się zgadzać. */
function account() {
  let row: { rev: number; data: unknown } | null = null;
  const log: string[] = [];
  const remote: Remote = {
    read: async (known) => {
      log.push('read');
      return row && (row.rev === known ? { rev: row.rev } : row);
    },
    write: async (data, rev) => {
      log.push('write');
      if ((row?.rev ?? 0) !== rev) return false;
      row = { rev: rev + 1, data };
      return true;
    },
  };
  return { remote, log };
}
function phone(start: State) {
  const p = {
    now: { ...start, link: { user: 'u', email: 'u@u.pl', rev: 0, dirty: false } } as State,
    sync: (remote: Remote) =>
      syncOnce(remote, {
        state: () => p.now,
        commit: (change) => {
          p.now = change(p.now);
        },
      }),
    learn: (en: string, c: Card) => {
      p.now = { ...p.now, cards: { ...p.now.cards, [en]: c }, link: { ...p.now.link!, dirty: true } };
    },
  };
  return p;
}

test('dwa telefony: postęp z jednego pojawia się na drugim, a bez zmian nic się nie wysyła', async () => {
  const { remote, log } = account();
  const a = phone(state({ cards: { a: card(3, 104) }, settings: plan(10) }));
  const b = phone(emptyState());
  await a.sync(remote);
  await b.sync(remote);
  assert.deepEqual(b.now.cards, a.now.cards);
  assert.equal(b.now.settings.minutes, 10);
  await a.sync(remote);
  log.length = 0;
  await a.sync(remote);
  assert.deepEqual(log, ['read']);
  // Oba uczą się bez sieci, potem łączą się po kolei.
  a.learn('x', card(2, 110));
  b.learn('y', card(2, 111));
  await a.sync(remote);
  await b.sync(remote);
  await a.sync(remote);
  assert.deepEqual(Object.keys(a.now.cards).sort(), ['a', 'x', 'y']);
  assert.deepEqual(b.now.cards, a.now.cards);
});

test('zapis w tej samej chwili z dwóch urządzeń niczego nie gubi', async () => {
  const { remote } = account();
  const a = phone(state({ cards: { a: card(2, 100) } }));
  const b = phone(state({ cards: { b: card(2, 100) } }));
  await Promise.all([a.sync(remote), b.sync(remote)]);
  await a.sync(remote);
  assert.deepEqual(Object.keys(a.now.cards).sort(), ['a', 'b']);
});

test('odpowiedź w trakcie wysyłania czeka na następny zapis', async () => {
  const { remote } = account();
  const a = phone(state({ cards: { a: card(2, 100) } }));
  const slow: Remote = {
    ...remote,
    write: async (data, rev) => {
      a.learn('w', card(2, 100));
      return remote.write(data, rev);
    },
  };
  await a.sync(slow);
  assert.deepEqual([a.now.link!.rev, a.now.link!.dirty], [1, true]);
  await a.sync(remote);
  assert.deepEqual([a.now.link!.rev, a.now.link!.dirty], [2, false]);
});

test('puste konto po stronie serwera nie kasuje postępu z telefonu', async () => {
  const a = phone(state({ cards: { a: card(2, 100) } }));
  await a.sync(account().remote);
  await a.sync(account().remote);
  assert.deepEqual([Object.keys(a.now.cards), a.now.link!.rev], [['a'], 1]);
});
