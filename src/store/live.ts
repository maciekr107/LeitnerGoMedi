import type { State } from '@/lib/leitner';

/** Otwarta aplikacja trzyma postęp w pamięci, więc widżet odpowiada przez nią, a nie obok niej. */
type Live = { state: () => State; answer: (en: string, known: boolean) => void; saved: () => Promise<unknown> };

let live: Live | null = null;
export const liveApp = () => live;
export const setLiveApp = (app: Live | null) => {
  live = app;
};

let queue: Promise<unknown> = Promise.resolve();
/** Wczytanie bazy przez aplikację i odpowiedź z widżetu nigdy nie idą naraz. */
export function exclusive<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job);
  queue = run.catch(() => {});
  return run;
}
