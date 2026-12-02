import type { TaskNotificationData } from '@/types/TaskNotificationData';

import notifee, { type Event, EventType } from 'react-native-notify-kit';

import { PRESS_ACTION } from '@/types/PressAction';
import { TASK_SERVICES } from './tasks';
import { setupI18n } from '@/config/i18n';
import { cancelNotification, displayNotification } from './notifications';

type ForegroundParams = {
  selectTask(id: number): void;
  onForegroundTaskComplete(): Promise<void>;
};

export function setOnForegroundEvent(params: ForegroundParams) {
  return notifee.onForegroundEvent((event) =>
    handleEvent({ ...event, ...params }),
  );
}

export function setOnBackgroundEvent() {
  return notifee.onBackgroundEvent(handleEvent);
}

async function handleEvent({
  type,
  detail: { notification, pressAction },
  selectTask,
  onForegroundTaskComplete,
}: Event & Partial<ForegroundParams>) {
  if (type === EventType.DISMISSED) {
    await displayNotification(notification!);
    return;
  }

  const actionId = pressAction?.id;
  const { taskId, dueDate } = notification?.data as TaskNotificationData;

  if (actionId === PRESS_ACTION.DEFAULT) return selectTask?.(taskId);
  if (actionId !== PRESS_ACTION.COMPLETE) return;

  const taskFound = await TASK_SERVICES.findById(taskId);
  if (taskFound === null || taskFound.dueDate !== dueDate) {
    return cancelNotification(notification?.id);
  }

  setupI18n();
  await TASK_SERVICES.complete(taskFound);
  return onForegroundTaskComplete?.();
}
