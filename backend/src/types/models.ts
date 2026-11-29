export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface TaskRecord {
  id: string;
  user_id: string;
  raw_input: string;
  title: string;
  description: string;
  status: TaskStatus;
  ai_enhanced: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TimeLogRecord {
  id: string;
  task_id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number;
  note: string;
  created_at: string;
}

export interface TimeLogDto {
  id: string;
  taskId: string;
  taskTitle?: string;
  taskStatus?: TaskStatus;
  userId: string;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  isActive: boolean;
  note: string;
  createdAt: string;
}

export interface TaskDto {
  id: string;
  userId: string;
  rawInput: string;
  title: string;
  description: string;
  status: TaskStatus;
  aiEnhanced: boolean;
  totalTrackedSeconds: number;
  activeLog: TimeLogDto | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DailySummaryDto {
  date: string;
  totalTrackedSecondsToday: number;
  tasksWorkedOnCount: number;
  completedTasksCount: number;
  inProgressTasksCount: number;
  pendingTasksCount: number;
  tasksWorkedOn: Array<{
    taskId: string;
    title: string;
    status: TaskStatus;
    trackedSecondsToday: number;
    totalTrackedSeconds: number;
    hasActiveTimer: boolean;
  }>;
  completedTasks: TaskDto[];
  unfinishedTasks: TaskDto[];
}
