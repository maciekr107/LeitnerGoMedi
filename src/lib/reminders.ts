// Kiedy i o czym przypominać. Czyste funkcje; powiadomienia ustawia notify.ts.

import { isDue, type State } from './leitner.ts';

/** Godziny przypomnień (indeks = ile razy dziennie). */
export const REMINDER_HOURS = [[], [18], [9, 19], [9, 14, 19], [9, 13, 17, 20]] as const;
/** iOS trzyma najwyżej 64 zaplanowane powiadomienia: 4 razy 14 to 56. */
const DAYS = 14;

export type Reminder = { at: Date; body: string };

export function reminderHours(count: number): string {
  const hours = (REMINDER_HOURS[count] ?? []).map((h) => `${h}:00`);
  return hours.length > 1 ? `${hours.slice(0, -1).join(', ')} i ${hours.at(-1)}` : (hours[0] ?? '');
}

/**
 * Przypomnienia na najbliższe dwa tygodnie. Dziś tylko wtedy, gdy zostały fiszki do zrobienia.
 * Plan powstaje na nowo przy każdym otwarciu aplikacji, więc kto przestał się uczyć, po 14 dniach ma spokój.
 */
export function planReminders(state: State, today: number, now: Date): Reminder[] {
  const { reminders, minutes, newPerDay } = state.settings;
  const cards = Object.values(state.cards);
  const out: Reminder[] = [];
  for (let d = 0; d < DAYS; d++) {
    const work = cards.some((c) => isDue(c, today + d)) || (d > 0 && newPerDay > 0);
    if (!work) continue;
    (REMINDER_HOURS[reminders] ?? []).forEach((hour, i) => {
      const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, hour);
      if (at <= now) return;
      const body = i
        ? 'Dzisiejsze fiszki jeszcze czekają.'
        : `Dzisiejsze fiszki czekają.${minutes ? ` To około ${minutes} ${minutes === 1 ? 'minuty' : 'minut'}.` : ''}`;
      out.push({ at, body });
    });
  }
  return out;
}
