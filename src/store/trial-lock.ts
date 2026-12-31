import { useSyncExternalStore } from 'react';

import { TRIAL_WAIT, trialWait } from '@/lib/leitner';
import { useApp } from '@/store/app-store';

const STEP = 5000;
const subscribe = (tick: () => void) => {
  const timer = setInterval(tick, STEP);
  return () => clearInterval(timer);
};
const clock = () => Math.ceil(Date.now() / STEP) * STEP;

/** Godzina następnej próby testu przeskoku, na przykład „14:35”; null, gdy można zacząć. */
export function useTrialLock(): string | null {
  const { trial } = useApp().state;
  const now = useSyncExternalStore(subscribe, clock);
  if (!trialWait(trial, now)) return null;
  return new Date(trial + TRIAL_WAIT + 6e4).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
}
