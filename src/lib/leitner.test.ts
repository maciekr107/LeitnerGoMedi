import assert from 'node:assert/strict';
import test from 'node:test';

import * as L from './leitner.ts';

const many = (n: number) => Array.from({ length: n }, (_, i) => ({ en: `w${i}`, pack: Math.floor(i / 500) + 1 }));
const card = (box: number, due = 0, seen = true): L.Card => ({ box, due, seen, ok: 0, bad: 0 });

test('nowa fiszka zaczyna w przegródce 1 i jest na dziś', () => {
  assert.deepEqual(L.newCard(100), { box: 1, due: 100, seen: false, ok: 0, bad: 0 });
});

test('dobra odpowiedź przesuwa dokładnie o jedną przegródkę, z przerwami 2, 4, 7 i 14 dni', () => {
  let c = L.newCard(100);
  const path: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const day = c.due;
    c = L.review(c, true, day);
    path.push([c.box, c.due - day]);
  }
  assert.deepEqual(path, [[2, 2], [3, 4], [4, 7], [5, 14]]);
});

test('słowo znane od pierwszego razu trafia do przegródki 2, nie do 5', () => {
  assert.equal(L.review(L.newCard(1), true, 1).box, 2);
});

test('dobra odpowiedź w przegródce 5 kończy naukę: fiszka wychodzi z pudełka', () => {
  const c = L.review(card(5, 50), true, 50);
  assert.equal(c.box, L.LEARNED);
  assert.equal(L.isDue(c, 9999), false);
});

test('pomyłka z każdej przegródki cofa do pierwszej, na jutro', () => {
  for (let box = 1; box <= 5; box++) {
    const c = L.review(card(box, 50), false, 50);
    assert.deepEqual([c.box, c.due, c.bad], [1, 51, 1]);
  }
});

test('przez rok losowych odpowiedzi fiszka nigdy nie przeskakuje przegródki', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const words = many(300);
  let s: L.State = { ...L.emptyState(), settings: { ...L.DEFAULT_SETTINGS, newPerDay: 10 } };
  for (let day = 1; day <= 365; day++) {
    s = L.dealNew(words, s, day);
    for (const w of L.todayQueue(words, s, day)) {
      const before = s.cards[w.en];
      const known = random() < 0.8;
      s = L.answer(words, s, w.en, known, day);
      const after = s.cards[w.en];
      assert.equal(after.box, known ? before.box + 1 : 1);
      // Druga odpowiedź tego samego dnia niczego nie zmienia.
      assert.equal(L.answer(words, s, w.en, true, day), s);
    }
    assert.equal(L.todayQueue(words, s, day).length, 0);
  }
  assert.ok(Object.values(s.cards).filter((c) => c.box === L.LEARNED).length > 200);
});

test('dzienna porcja nowych: po kolei, do limitu, raz dziennie', () => {
  const words = many(1000);
  let s = L.dealNew(words, L.emptyState(), 10);
  assert.deepEqual(Object.keys(s.cards).slice(0, 2), ['w0', 'w1']);
  assert.equal(Object.keys(s.cards).length, 20);
  assert.equal(L.dealNew(words, s, 10), s);
  // Nietknięte nowe nie narastają przez kolejne dni.
  s = L.dealNew(words, s, 14);
  assert.equal(Object.keys(s.cards).length, 20);
  s = L.answer(words, s, 'w0', true, 14);
  assert.equal(Object.keys(L.dealNew(words, s, 14).cards).length, 20);
  assert.equal(Object.keys(L.dealNew(words, s, 15).cards).length, 21);
});

test('podniesienie limitu dokłada fiszki jeszcze tego samego dnia', () => {
  const words = many(100);
  let s = L.dealNew(words, L.emptyState(), 1);
  s = L.dealNew(words, { ...s, settings: { ...s.settings, newPerDay: 30 } }, 1);
  assert.equal(Object.keys(s.cards).length, 30);
  s = L.dealNew(words, { ...s, settings: { ...s.settings, newPerDay: 0 } }, 2);
  assert.equal(Object.keys(s.cards).length, 30);
});

test('nowe słowa pochodzą tylko z otwartych pakietów', () => {
  const s = { ...L.emptyState(), settings: { ...L.DEFAULT_SETTINGS, newPerDay: 2000 } };
  assert.equal(Object.keys(L.dealNew(many(1500), s, 1).cards).length, 500);
  assert.equal(Object.keys(L.dealNew(many(1500), { ...s, unlocked: 2 }, 1).cards).length, 1000);
});

test('fiszka słowa, którego nie ma już w bazie, znika z pudełka', () => {
  const s = { ...L.emptyState(), cards: { w0: card(2), usunięte: card(1) } };
  assert.deepEqual(Object.keys(L.dropUnknown(many(2), s).cards), ['w0']);
  const same = { ...s, cards: { w0: card(2) } };
  assert.equal(L.dropUnknown(many(2), same), same);
});

test('kolejka: zaległe najpierw, nowe równo między nimi, bez fiszek na później', () => {
  const words = many(9);
  const cards: L.State['cards'] = {
    w0: card(2, 10), w1: card(3, 8), w2: card(1, 11), w3: card(1, 10), w4: card(5, 9),
    w5: L.newCard(10), w6: L.newCard(10), w7: { ...card(L.LEARNED), due: 0 },
  };
  const q = L.todayQueue(words, { ...L.emptyState(), cards }, 10).map((w) => w.en);
  assert.deepEqual(q.filter((x) => x !== 'w5' && x !== 'w6'), ['w1', 'w4', 'w3', 'w0']);
  assert.equal(q.length, 6);
  assert.deepEqual([q.indexOf('w5'), q.indexOf('w6')], [2, 5]);
});

test('pakiet otwiera się po progu (przegródka 5 i nauczone) i nie zamyka po pomyłce', () => {
  const words = many(1000);
  let s = L.emptyState();
  for (let i = 0; i < 448; i++) s.cards[`w${i}`] = card(i % 2 ? 5 : L.LEARNED);
  s.cards.w448 = card(4, 1);
  s.cards.w449 = card(4, 1);
  s = L.answer(words, s, 'w448', true, 1);
  assert.equal(s.unlocked, 1);
  s = L.answer(words, s, 'w449', true, 1);
  assert.equal(s.unlocked, 2);
  s = L.answer(words, s, 'w1', false, 1);
  assert.equal(s.unlocked, 2);
});

test('pomyłka wraca w tej samej nauce po kilku fiszkach', () => {
  assert.deepEqual(L.requeue([1, 2, 3, 4, 5], 9), [1, 2, 3, 4, 9, 5]);
  assert.deepEqual(L.requeue([1], 9), [1, 9]);
});

test('seria dni: dziś jeszcze bez nauki nie zeruje', () => {
  const d = { 8: { ok: 1, bad: 0, fresh: 0 }, 9: { ok: 0, bad: 0, fresh: 2 } };
  assert.equal(L.streak(d, 10), 2);
  assert.equal(L.streak(d, 11), 0);
  assert.equal(L.streak({ ...d, 10: { ok: 0, bad: 1, fresh: 0 } }, 10), 3);
});

test('numer dnia zmienia się o lokalnej północy, także przy zmianie czasu', () => {
  const a = L.dayNumber(new Date(2026, 9, 25, 0, 0, 1));
  assert.equal(L.dayNumber(new Date(2026, 9, 25, 23, 59)), a);
  assert.equal(L.dayNumber(new Date(2026, 9, 26, 0, 0, 1)), a + 1);
});

test('nieznane nowe słowo to nauka, a nie pomyłka', () => {
  const words = many(3);
  let s = L.dealNew(words, L.emptyState(), 1);
  s = L.answer(words, s, 'w0', false, 1);
  assert.deepEqual(s.days[1], { ok: 0, bad: 0, fresh: 1 });
  assert.deepEqual([s.cards.w0.box, s.cards.w0.due, s.cards.w0.bad], [1, 2, 0]);
  s = L.answer(words, s, 'w0', false, 2);
  assert.deepEqual(s.days[2], { ok: 0, bad: 1, fresh: 0 });
  assert.equal(s.cards.w0.bad, 1);
});

test('liczniki przegródek i najbliższa powtórka', () => {
  const cards = { a: card(1, 5), b: card(2, 8), c: card(L.LEARNED), d: card(2, 4) };
  assert.deepEqual(L.boxCounts(cards, 5), { all: [0, 1, 2, 0, 0, 0, 1], due: [0, 1, 1, 0, 0, 0, 0] });
  assert.equal(L.nextReviewIn({ b: card(2, 8) }, 5), 3);
  assert.equal(L.nextReviewIn({ c: card(L.LEARNED) }, 5), null);
});

test('po teście otwiera się wybrany pakiet, a nowe słowa przychodzą już z niego', () => {
  const words = many(2000);
  let s = L.dealNew(words, L.emptyState(), 1);
  s = L.answer(words, s, 'w0', true, 1);
  s = L.skipTo(words, { ...s, trial: 5 }, 3, 1);
  assert.deepEqual([s.unlocked, s.skipped, s.trial], [3, [1, 2], 0]);
  // Rozpoczęta fiszka zostaje, 19 nietkniętych ustępuje miejsca słowom z pakietu 3.
  assert.equal(s.cards.w0.box, 2);
  assert.equal(s.cards.w1, undefined);
  assert.equal(Object.keys(s.cards).length, 20);
  assert.ok(s.cards.w1000 && s.cards.w1018 && !s.cards.w1019);
  // Powrót do pominiętego pakietu.
  s = L.dealNew(words, { ...s, skipped: [2] }, 2);
  s = L.dealNew(words, { ...s, settings: { ...s.settings, newPerDay: 25 } }, 2);
  assert.ok(s.cards.w1);
});

test('przeskok nie pomija pakietów, które są już za uczniem', () => {
  const s = L.skipTo(many(2500), { ...L.emptyState(), unlocked: 3 }, 5, 1);
  assert.deepEqual(s.skipped, [3, 4]);
});

test('słowa do testu są różne i pochodzą z pakietu tuż przed wybranym', () => {
  const words = many(1500);
  for (const r of [0, 0.5, 0.999]) {
    const nrs = L.trialWords(words, 3, () => r).map((w) => Number(w.en.slice(1)));
    assert.equal(new Set(nrs).size, L.TRIAL_SIZE);
    assert.ok(nrs.every((n) => n >= 500 && n < 1000));
  }
});

test('nieudany test blokuje następny na godzinę, a cofnięty zegar nie blokuje na dłużej', () => {
  assert.equal(L.trialWait(0, 1e12), 0);
  assert.equal(L.trialWait(1e12, 1e12), 36e5);
  assert.equal(L.trialWait(1e12, 1e12 + 36e5 - 1), 1);
  assert.equal(L.trialWait(1e12, 1e12 + 36e5), 0);
  assert.equal(L.trialWait(1e12, 1e12 - 5), 0);
});

test('wybór czasu dopasowuje porcję od razu, także w dół', () => {
  const words = many(1000);
  let s = L.dealNew(words, L.emptyState(), 1);
  assert.ok(L.isNewcomer(s));
  s = L.setMinutes(words, s, 5, 1);
  assert.equal(Object.keys(s.cards).length, 5);
  assert.ok(!L.isNewcomer(s));
  s = L.setMinutes(words, L.answer(words, s, 'w0', true, 1), 15, 1);
  assert.equal(Object.keys(s.cards).length, 15);
});

for (const minutes of [5, 10, 17, 30]) {
  test(`nauka mieści się w wybranych ${minutes} minutach, a porcja nie rośnie w ciągu dnia`, () => {
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const words = many(1500);
    let s = L.setMinutes(words, { ...L.emptyState(), unlocked: 3 }, minutes, 1);
    for (let day = 1; day <= 200; day++) {
      s = L.dealNew(words, s, day);
      const queue = L.todayQueue(words, s, day);
      const fresh = queue.filter((w) => !s.cards[w.en].seen).length;
      const time = (queue.length + fresh) * L.CARD_SECONDS;
      assert.ok(time <= minutes * 60 * 1.35, `dzień ${day}: ${time} s z ${minutes * 60}`);
      queue.forEach((w, i) => {
        s = L.answer(words, s, w.en, random() < 0.85, day);
        // Co kilka fiszek wystarczy: dokładanie w połowie nauki pokazałoby się tak samo.
        if (i % 10 === 0 || i === queue.length - 1) assert.equal(L.dealNew(words, s, day), s);
      });
    }
    const learned = Object.values(s.cards).filter((c) => c.box === L.LEARNED).length;
    assert.ok(learned > minutes * 40, `${learned}`);
  });
}

test('pakiety eksperckie nie wchodzą na główną drogę, a włączone dają nowe słowa na zmianę z nią', () => {
  const words = [...many(600), ...Array.from({ length: 30 }, (_, i) => ({ en: `x${i}`, pack: i < 20 ? 101 : 203 }))];
  assert.equal(L.packCount(words), 2);
  let s: L.State = { ...L.emptyState(), settings: { ...L.DEFAULT_SETTINGS, newPerDay: 6 } };
  s = L.dealNew(words, s, 1);
  assert.deepEqual(Object.keys(s.cards), ['w0', 'w1', 'w2', 'w3', 'w4', 'w5']);
  s = L.answer(words, s, 'w0', true, 1);
  s = L.toggleExpert(words, s, 101, 1);
  // Rozpoczęta fiszka zostaje, a reszta dzisiejszej porcji rozdaje się od nowa.
  assert.deepEqual(Object.keys(s.cards), ['w0', 'w1', 'x0', 'w2', 'x1', 'w3']);
  s = L.toggleExpert(words, s, 203, 1);
  assert.deepEqual(Object.keys(s.cards), ['w0', 'w1', 'x0', 'x20', 'w2', 'x1']);
  s = L.answer(words, s, 'x0', true, 1);
  s = L.toggleExpert(words, L.toggleExpert(words, s, 101, 1), 203, 1);
  assert.deepEqual([s.expert, s.cards.x0.box, s.cards.x1, Object.keys(s.cards).length], [[], 2, undefined, 6]);
});

test('gdy główna droga się skończy, nowe słowa daje sam pakiet ekspercki', () => {
  const words = [{ en: 'a', pack: 1 }, { en: 'b', pack: 101 }, { en: 'c', pack: 101 }];
  const s = L.dealNew(words, { ...L.emptyState(), expert: [101] }, 1);
  assert.deepEqual(Object.keys(s.cards), ['a', 'b', 'c']);
});
