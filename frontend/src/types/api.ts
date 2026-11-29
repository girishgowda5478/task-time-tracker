export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface TimeLog {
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

export interface Task {
  id: string;
  userId: string;
  rawInput: string;
  title: string;
  description: string;
  status: TaskStatus;
  aiEnhanced: boolean;
  totalTrackedSeconds: number;
  activeLog: TimeLog | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EnhancedSuggestion {
  title: string;
  description: string;
  source: 'gemini' | 'openai' | 'smart-nlp';
}

export interface DailySummary {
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
  completedTasks: Task[];
  unfinishedTasks: Task[];
}
