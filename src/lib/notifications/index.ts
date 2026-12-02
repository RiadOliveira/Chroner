import notifee, {
  type Notification,
  TriggerType,
  AlarmType,
} from 'react-native-notify-kit';

import {
  CHANNEL_PARAMS,
  NOTIFICATION_BASE_PARAMS,
} from '@/constants/notificationParams';
import { PRESS_ACTION } from '@/types/PressAction';
import { isPast } from 'date-fns';
import { syncNotificationService } from './service';

import i18n from '@/config/i18n';

type NotificationParams = {
  id?: string;
  title?: string;
  body?: string;
  data?: Notification['data'];
};
type SchedulingParams = NotificationParams & { date: Date };

export function registerForegroundService() {
  return notifee.registerForegroundService(() => new Promise(() => {}));
}

export function setupNotifications() {
  return notifee.requestPermission();
}

export function requestAlarmPermission() {
  return notifee.openAlarmPermissionSettings();
}

export async function displayNotification(params: NotificationParams) {
  const notification = await generateNotification(params);
  return notifee.displayNotification(notification);
}

export async function scheduleNotification(params: SchedulingParams) {
  const notificationId = await handleNotificationScheduling(params);
  await syncNotificationService();

  return notificationId;
}

export async function cancelNotification(notificationId?: string | null) {
  if (!notificationId) return;

  await notifee.cancelNotification(notificationId);
  return syncNotificationService();
}

export async function cancelAllNotifications() {
  await notifee.cancelAllNotifications();
  return syncNotificationService();
}

async function generateNotification(params: NotificationParams) {
  const channelId = await notifee.createChannel(CHANNEL_PARAMS.default);

  return {
    ...params,
    android: {
      ...NOTIFICATION_BASE_PARAMS.default,
      channelId,
      actions: [
        {
          title: i18n.t('notification.completeAction'),
          pressAction: {
            id: PRESS_ACTION.COMPLETE,
            launchActivity: undefined,
          },
        },
      ],
    },
  } as Notification;
}

async function handleNotificationScheduling({
  date,
  ...params
}: SchedulingParams) {
  if (isPast(date)) return displayNotification(params);

  const notification = await generateNotification(params);
  return notifee.createTriggerNotification(notification, {
    type: TriggerType.TIMESTAMP,
    timestamp: date.getTime(),
    alarmManager: { type: AlarmType.SET_ALARM_CLOCK },
  });
}
