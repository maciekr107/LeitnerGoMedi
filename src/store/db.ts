import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { type Card, type Day, DEFAULT_SETTINGS, emptyState, type State } from '@/lib/leitner';

// Zwykłe asynchroniczne API: synchroniczne (używane przez ORM-y) ma na webie limit 1 MB
// na wynik zapytania, a tu docelowo wczytujemy tysiące wierszy.

const VERSION = 1;
const CHUNK = 200;
/** Pola stanu, które leżą w tabeli meta, każde jako JSON. */
const META = ['settings', 'dealt', 'unlocked', 'skipped', 'expert', 'trial', 'changedAt', 'link'] as const;

export async function openDb(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync('leitnergomedi.db');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((row?.user_version ?? 0) < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS cards (
        word TEXT PRIMARY KEY NOT NULL,
        box INTEGER NOT NULL CHECK (box BETWEEN 1 AND 6),
        due INTEGER NOT NULL,
        seen INTEGER NOT NULL,
        ok INTEGER NOT NULL,
        bad INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS days (
        day INTEGER PRIMARY KEY NOT NULL,
        ok INTEGER NOT NULL,
        bad INTEGER NOT NULL,
        fresh INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS edits (word TEXT PRIMARY KEY NOT NULL, pl TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      PRAGMA user_version = ${VERSION};
    `);
  }
  return db;
}

type CardRow = { word: string; box: number; due: number; seen: number; ok: number; bad: number };

export async function loadState(db: SQLiteDatabase): Promise<State> {
  const state = emptyState();
  for (const r of await db.getAllAsync<CardRow>('SELECT * FROM cards')) {
    state.cards[r.word] = { box: r.box, due: r.due, seen: r.seen === 1, ok: r.ok, bad: r.bad };
  }
  for (const r of await db.getAllAsync<Day & { day: number }>('SELECT * FROM days')) {
    state.days[r.day] = { ok: r.ok, bad: r.bad, fresh: r.fresh };
  }
  for (const r of await db.getAllAsync<{ word: string; pl: string }>('SELECT * FROM edits')) {
    state.edits[r.word] = JSON.parse(r.pl);
  }
  for (const r of await db.getAllAsync<{ key: string; value: string }>('SELECT * FROM meta')) {
    if (r.key === 'settings') state.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(r.value) };
    else if (META.some((k) => k === r.key)) Object.assign(state, { [r.key]: JSON.parse(r.value) });
  }
  return state;
}

/** Wpisy, które są nowe albo zmienione, i te, które zniknęły. */
function changes<T>(prev: Record<string, T>, next: Record<string, T>) {
  if (prev === next) return { set: [] as [string, T][], del: [] as string[] };
  return {
    set: Object.entries(next).filter(([k, v]) => prev[k] !== v),
    del: Object.keys(prev).filter((k) => !(k in next)),
  };
}

async function upsert(db: SQLiteDatabase, table: string, columns: string[], rows: (string | number)[][]) {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const part = rows.slice(i, i + CHUNK);
    const row = `(${columns.map(() => '?').join(',')})`;
    await db.runAsync(
      `INSERT OR REPLACE INTO ${table} (${columns.join(',')}) VALUES ${part.map(() => row).join(',')}`,
      part.flat(),
    );
  }
}

/** Zapisuje tylko różnicę między dwoma stanami, w jednej transakcji. */
export async function saveChanges(db: SQLiteDatabase, prev: State, next: State): Promise<void> {
  const cards = changes<Card>(prev.cards, next.cards);
  const days = changes<Day>(prev.days, next.days);
  const edits = changes<string[]>(prev.edits, next.edits);
  const meta = META.filter((k) => prev[k] !== next[k]);
  await db.withTransactionAsync(async () => {
    for (const w of cards.del) await db.runAsync('DELETE FROM cards WHERE word = ?', w);
    for (const d of days.del) await db.runAsync('DELETE FROM days WHERE day = ?', Number(d));
    for (const w of edits.del) await db.runAsync('DELETE FROM edits WHERE word = ?', w);
    await upsert(db, 'cards', ['word', 'box', 'due', 'seen', 'ok', 'bad'],
      cards.set.map(([w, c]) => [w, c.box, c.due, c.seen ? 1 : 0, c.ok, c.bad]));
    await upsert(db, 'days', ['day', 'ok', 'bad', 'fresh'],
      days.set.map(([d, x]) => [Number(d), x.ok, x.bad, x.fresh]));
    await upsert(db, 'edits', ['word', 'pl'], edits.set.map(([w, pl]) => [w, JSON.stringify(pl)]));
    await upsert(db, 'meta', ['key', 'value'], meta.map((k) => [k, JSON.stringify(next[k])]));
  });
}
