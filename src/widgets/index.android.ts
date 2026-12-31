import { isRunningInExpoGo } from 'expo';

import type { State } from '@/lib/leitner';

// Expo Go nie ma natywnej części widżetów i samo wczytanie biblioteki zatrzymałoby aplikację.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- import u góry wczytałby ją zawsze
const task = (): typeof import('./task') | null => (isRunningInExpoGo() ? null : require('./task'));

export function registerWidgets(): void {
  task()?.register();
}
export function refreshWidgets(state: State): void {
  task()?.redraw(state).catch(() => {});
}
