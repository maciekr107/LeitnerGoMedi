import type { Reminder } from './reminders';

/** Zamknięta karta przeglądarki nie wyśle powiadomienia, więc przypomina tylko aplikacja w telefonie. */
export const CAN_REMIND = false;
export const askToRemind = async (): Promise<boolean> => false;
export const setReminders = async (_plan: Reminder[]): Promise<void> => {};
