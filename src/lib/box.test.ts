import assert from 'node:assert/strict';
import test from 'node:test';

import { bandRect, G, level, LEVELS, project, sideStack, tabRect, visibleCards, Z } from './box.ts';

const K = [0, 1, 2, 3, 4];

test('przegródki idą po kolei w głąb i na obrazie mają równą wysokość', () => {
  assert.ok(Math.abs(Z[0] - G.T) < 1e-6 && Math.abs(Z[5] - (G.L - G.T)) < 1e-6);
  const heights = K.map((k) => project(350, Z[k + 1]) - project(350, Z[k]));
  for (const h of heights) assert.ok(Math.abs(h - heights[0]) < 0.01);
});

test('liczba narysowanych fiszek rośnie z ich liczbą i mieści się w przegródce', () => {
  for (let n = 0; n <= 8; n++) assert.equal(level(n), n);
  let last = 0;
  for (let n = 1; n <= 10000; n++) {
    const v = visibleCards(n);
    assert.ok(v >= last && v <= G.NMAX);
    assert.ok(LEVELS.includes(level(n)));
    last = v;
  }
  assert.equal(level(500), G.NMAX);
});

test('stos w widoku z boku stoi przy swojej ściance i nie wychodzi z przegródki', () => {
  for (const k of K) {
    assert.equal(sideStack(k, 0).w, 0);
    let last = 0;
    for (const n of [1, 3, 8, 40, 500, 9000]) {
      const { x, w } = sideStack(k, n);
      assert.ok(x > Z[k] && w >= last, `${k} ${n}`);
      last = w;
    }
  }
});

test('napis przegródki leży na jej obrazie', () => {
  for (const k of K) {
    const [t, b] = [tabRect(k), bandRect(k)];
    assert.ok(t.x > b.x && t.x + t.w < b.x + b.w && t.y + t.h < b.y + b.h && t.y > b.y);
  }
});
