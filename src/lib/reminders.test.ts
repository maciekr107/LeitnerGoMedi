import assert from 'node:assert/strict';
import test from 'node:test';

import { emptyState, newCard, review, type State } from './leitner.ts';
import { planReminders, reminderHours } from './reminders.ts';

const state = (reminders: number, cards: State['cards'], newPerDay = 10): State => ({
  ...emptyState(),
  cards,
  settings: { ...emptyState().settings, minutes: 10, reminders, newPerDay },
});
const noon = new Date(2026, 5, 10, 12, 0);

test('dziś tylko godziny, które jeszcze nie minęły; razem najwyżej tyle, ile przyjmie iOS', () => {
  const plan = planReminders(state(3, { a: newCard(100) }), 100, noon);
  assert.equal(plan.length, 2 + 13 * 3);
  assert.deepEqual(plan.slice(0, 3).map((r) => [r.at.getDate(), r.at.getHours()]), [[10, 14], [10, 19], [11, 9]]);
  assert.equal(plan[2].body, 'Dzisiejsze fiszki czekają. To około 10 minut.');
  assert.ok(planReminders(state(4, { a: newCard(100) }), 100, new Date(2026, 5, 10, 0, 1)).length <= 64);
});

test('po skończonej porcji cisza do jutra, a bez nowych słów aż do najbliższej powtórki', () => {
  const done = { a: review(newCard(100), true, 100) };
  assert.equal(planReminders(state(1, done), 100, noon)[0].at.getDate(), 11);
  assert.equal(planReminders(state(1, done, 0), 100, noon)[0].at.getDate(), 12);
});

test('zero przypomnień to zero', () => {
  assert.deepEqual(planReminders(state(0, { a: newCard(100) }), 100, noon), []);
  assert.deepEqual([reminderHours(0), reminderHours(1), reminderHours(3)], ['', '18:00', '9:00, 14:00 i 19:00']);
});
