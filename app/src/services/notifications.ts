import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const REMINDERS = [
  { hour: 8, minute: 30, title: 'Breakfast?', body: 'Snap it before the first bite.' },
  { hour: 12, minute: 45, title: 'Lunch time', body: 'One photo keeps your streak going.' },
  { hour: 19, minute: 30, title: 'Dinner check-in', body: 'Snap dinner, and peek at tomorrow’s plan.' },
];

/** Daily meal reminders (local notifications, no server). Returns false if permission is refused. */
export async function setReminders(on: boolean): Promise<boolean> {
  if (Platform.OS === 'web') return on;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!on) return true;
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return false;
  for (const r of REMINDERS) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: r.hour, minute: r.minute },
    });
  }
  return true;
}
