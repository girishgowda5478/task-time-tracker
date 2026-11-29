import type {
  DailySummary,
  EnhancedSuggestion,
  Task,
  TaskStatus,
  TimeLog,
  User,
} from '../types/api';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`/api${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || `Request failed with status ${response.status}`;
    const code = payload?.error?.code || 'REQUEST_ERROR';
    throw new ApiError(response.status, code, message);
  }
  return payload as T;
}

export const api = {
  auth: {
    me: () => request<{ user: User }>('/auth/me'),
    signup: (data: { name: string; email: string; password: string }) =>
      request<{ user: User; token: string }>('/auth/signup', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    login: (data: { email: string; password: string }) =>
      request<{ user: User; token: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    logout: () =>
      request<{ message: string }>('/auth/logout', {
        method: 'POST',
      }),
  },

  tasks: {
    list: (filters?: { status?: TaskStatus; search?: string }) => {
      const params = new URLSearchParams();
      if (filters?.status) params.set('status', filters.status);
      if (filters?.search) params.set('search', filters.search);
      const qs = params.toString();
      return request<{ tasks: Task[] }>(`/tasks${qs ? `?${qs}` : ''}`);
    },
    enhance: (input: string) =>
      request<{ suggestion: EnhancedSuggestion }>('/tasks/enhance', {
        method: 'POST',
        body: JSON.stringify({ input }),
      }),
    create: (data: {
      rawInput: string;
      title?: string;
      description?: string;
      status?: TaskStatus;
      useAi?: boolean;
      aiEnhanced?: boolean;
    }) =>
      request<{ task: Task }>('/tasks', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: { title?: string; description?: string; status?: TaskStatus }) =>
      request<{ task: Task }>(`/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    remove: (id: string) =>
      request<{ message: string }>(`/tasks/${id}`, {
        method: 'DELETE',
      }),
    startTimer: (id: string, note = '') =>
      request<{ timeLog: TimeLog; stoppedPreviousLogId: string | null; task: Task }>(
        `/tasks/${id}/timer/start`,
        {
          method: 'POST',
          body: JSON.stringify({ note }),
        }
      ),
    stopTimer: (id: string, note?: string) =>
      request<{ timeLog: TimeLog; task: Task }>(`/tasks/${id}/timer/stop`, {
        method: 'POST',
        body: JSON.stringify(note !== undefined ? { note } : {}),
      }),
  },

  timeLogs: {
    list: (filters?: { taskId?: string; date?: string }) => {
      const params = new URLSearchParams();
      if (filters?.taskId) params.set('taskId', filters.taskId);
      if (filters?.date) {
        params.set('date', filters.date);
        params.set('tzOffset', String(new Date().getTimezoneOffset()));
      }
      const qs = params.toString();
      return request<{ timeLogs: TimeLog[] }>(`/time-logs${qs ? `?${qs}` : ''}`);
    },
    create: (data: { taskId: string; startedAt: string; endedAt: string; note?: string }) =>
      request<{ timeLog: TimeLog }>('/time-logs', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: { note?: string; startedAt?: string; endedAt?: string }) =>
      request<{ timeLog: TimeLog }>(`/time-logs/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    remove: (id: string) =>
      request<{ message: string }>(`/time-logs/${id}`, {
        method: 'DELETE',
      }),
  },

  summary: {
    daily: (date?: string) => {
      const params = new URLSearchParams();
      if (date) params.set('date', date);
      params.set('tzOffset', String(new Date().getTimezoneOffset()));
      return request<{ summary: DailySummary }>(`/summary/daily?${params.toString()}`);
    },
  },
};
