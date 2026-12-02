import type { DefaultProps } from '@/types/DefaultProps';
import type { Task, TaskDTO } from '@/types/Task';
import type { TaskNotificationData } from '@/types/TaskNotificationData';

import { COLOR } from '@/types/Color';
import { TASK_SERVICES } from '@/lib/tasks';
import { CREATE_TASK_INDEX } from '@/constants/createTaskIndex';
import { showToast } from '@/utils/showToast';
import { fetchTasks } from '@/utils/fetchTasks';
import { countOverdueTasks, countTaskNotifications } from '@/utils/taskChecks';
import { createContext, useContext, useEffect, useState } from 'react';

import i18n from '@/config/i18n';
import notifee from 'react-native-notify-kit';

type ContextType = {
  tasks: Task[];
  selectedIndex: number | undefined;
  selectTask(id: number | undefined): void;
  createTask(task: TaskDTO): Promise<void>;
  updateTask(task: TaskDTO): Promise<void>;
  deleteTask(task: Task): Promise<void>;
  completeTask(task: Task): Promise<void>;
  onForegroundTaskComplete(): Promise<void>;
  resetAllSchedulings(): Promise<void>;
};

const tasksContext = createContext<ContextType>({} as ContextType);

export function TasksContext({ children }: DefaultProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | undefined>(
    undefined,
  );

  useEffect(() => {
    async function handleInitialLoad() {
      const inititalTasks = await loadInitialTasks();
      setTasks(inititalTasks);

      const detail = await notifee.getInitialNotification();
      if (detail === null) return;

      const { notification } = detail;
      const { taskId } = notification.data as TaskNotificationData;

      const initialIndex = inititalTasks.findIndex(({ id }) => id === taskId);
      if (initialIndex === -1) return;

      const { notificationId: currentId } = inititalTasks[initialIndex];
      if (notification.id === currentId) setSelectedIndex(initialIndex);
    }

    handleInitialLoad();
  }, []);

  function selectTask(id: number | undefined) {
    if (id === undefined || id === CREATE_TASK_INDEX) {
      return setSelectedIndex(id);
    }

    const indexFound = tasks.findIndex(({ id: taskId }) => taskId === id);
    if (indexFound !== -1) setSelectedIndex(indexFound);
  }

  function reloadTasks() {
    return fetchTasks().then(setTasks);
  }

  async function createTask(task: TaskDTO) {
    await TASK_SERVICES.create(task);

    showToast({ message: i18n.t('toast.created'), color: COLOR.BLUE });
    return reloadTasks();
  }

  async function updateTask(task: TaskDTO) {
    const current = tasks.find(({ id }) => id === task.id)!;
    await TASK_SERVICES.update(current, task);

    showToast({ message: i18n.t('toast.updated'), color: COLOR.INDIGO });
    return reloadTasks();
  }

  async function deleteTask(task: Task) {
    await TASK_SERVICES.delete(task);

    showToast({ message: i18n.t('toast.deleted'), color: COLOR.RED });
    return reloadTasks();
  }

  async function onForegroundTaskComplete() {
    showToast({ message: i18n.t('toast.completed'), color: COLOR.PURPLE });
    return reloadTasks();
  }

  async function completeTask(task: Task) {
    await TASK_SERVICES.complete(task);
    return onForegroundTaskComplete();
  }

  return (
    <tasksContext.Provider
      value={{
        tasks,
        selectedIndex,
        selectTask,
        createTask,
        updateTask,
        deleteTask,
        completeTask,
        onForegroundTaskComplete,
        resetAllSchedulings: TASK_SERVICES.resetAllSchedulings,
      }}
    >
      {children}
    </tasksContext.Provider>
  );
}

export function useTasks() {
  return useContext(tasksContext);
}

async function loadInitialTasks() {
  const tasksFound = await fetchTasks();

  const overdueTaskCount = countOverdueTasks(tasksFound);
  const shouldReload = await handleNotificationsReload(overdueTaskCount);

  return shouldReload ? fetchTasks() : tasksFound;
}

async function handleNotificationsReload(overdueTaskCount: number) {
  if (overdueTaskCount === 0) return false;

  const notifications = await notifee.getDisplayedNotifications();
  if (overdueTaskCount === countTaskNotifications(notifications)) return false;

  await TASK_SERVICES.resetAllSchedulings();
  return true;
}
