import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Reminder } from './reminders';

export const CAN_REMIND = true;
const CHANNEL = 'przypomnienia';

/** Pyta o zgodę na powiadomienia. Android pokazuje pytanie dopiero, gdy istnieje kanał. */
export async function askToRemind(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Przypomnienia o nauce',
      // eslint-disable-next-line import/namespace -- wtyczka nie widzi wyliczeń z tego pakietu
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  return (await Notifications.requestPermissionsAsync()).granted;
}

let queue: Promise<void> = Promise.resolve();
let latest = 0;

/** Zastępuje cały plan przypomnień. Kolejne wywołania czekają na siebie, a liczy się ostatnie. */
export function setReminders(plan: Reminder[]): Promise<void> {
  const id = ++latest;
  queue = queue
    .then(async () => {
      if (id !== latest) return;
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!plan.length || !(await Notifications.getPermissionsAsync()).granted) return;
      for (const { at, body } of plan) {
        if (id !== latest) return;
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Czas na angielski', body },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
        });
      }
    })
    .catch(() => {});
  return queue;
}
