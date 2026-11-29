import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckSquare,
  Clock3,
  History,
  LogOut,
  Search,
} from 'lucide-react';
import { ApiError, api } from './api/client';
import { ActiveTimerBanner } from './components/ActiveTimerBanner';
import { AuthView } from './components/AuthView';
import { DailySummaryView } from './components/DailySummaryView';
import { TaskCaptureForm } from './components/TaskCaptureForm';
import { TaskCard } from './components/TaskCard';
import { TimeLogsView } from './components/TimeLogsView';
import { useNow } from './hooks/useNow';
import type { Task, TaskStatus, User } from './types/api';

type ActiveTab = 'tasks' | 'summary' | 'logs';
type StatusFilter = 'All' | TaskStatus;

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('tasks');

  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [refreshCounter, setRefreshCounter] = useState(0);

  const activeTask = useMemo(() => tasks.find((t) => Boolean(t.activeLog)) ?? null, [tasks]);
  const nowMs = useNow(Boolean(activeTask));

  const loadTasks = useCallback(async () => {
    setTasksLoading(true);
    try {
      const res = await api.tasks.list();
      setTasks(res.tasks);
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Failed to load tasks.');
    } finally {
      setTasksLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    api.auth
      .me()
      .then((res) => {
        if (mounted) {
          setUser(res.user);
        }
      })
      .catch(() => {
        if (mounted) {
          setUser(null);
        }
      })
      .finally(() => {
        if (mounted) {
          setAuthChecking(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      void loadTasks();
    } else {
      setTasks([]);
    }
  }, [user, loadTasks]);

  const handleLogout = async () => {
    await api.auth.logout().catch(() => undefined);
    setUser(null);
    setTasks([]);
    setActiveTab('tasks');
  };

  const handleTaskCreated = (task: Task) => {
    setTasks((prev) => [task, ...prev]);
    setRefreshCounter((c) => c + 1);
  };

  const handleStartTimer = async (taskId: string) => {
    setBannerError(null);
    setBusyTaskId(taskId);
    try {
      await api.tasks.startTimer(taskId);
      await loadTasks();
      setRefreshCounter((c) => c + 1);
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Could not start timer.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleStopTimer = async (taskId: string, note?: string) => {
    setBannerError(null);
    setBusyTaskId(taskId);
    try {
      await api.tasks.stopTimer(taskId, note);
      await loadTasks();
      setRefreshCounter((c) => c + 1);
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Could not stop timer.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleUpdateTask = async (
    taskId: string,
    patch: { title?: string; description?: string; status?: TaskStatus }
  ) => {
    setBannerError(null);
    setBusyTaskId(taskId);
    try {
      const { task } = await api.tasks.update(taskId, patch);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? task : t)));
      setRefreshCounter((c) => c + 1);
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Could not update task.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setBannerError(null);
    setBusyTaskId(taskId);
    try {
      await api.tasks.remove(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      setRefreshCounter((c) => c + 1);
    } catch (err) {
      setBannerError(err instanceof ApiError ? err.message : 'Could not delete task.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (statusFilter !== 'All' && task.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          task.title.toLowerCase().includes(q) ||
          task.description.toLowerCase().includes(q) ||
          task.rawInput.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [tasks, statusFilter, searchQuery]);

  const counts = useMemo(() => {
    return {
      All: tasks.length,
      Pending: tasks.filter((t) => t.status === 'Pending').length,
      'In Progress': tasks.filter((t) => t.status === 'In Progress').length,
      Completed: tasks.filter((t) => t.status === 'Completed').length,
    };
  }, [tasks]);

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <Clock3 className="w-5 h-5 text-indigo-600 animate-spin" />
          Loading TaskFlow...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuthenticated={(u) => setUser(u)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {activeTask && (
        <ActiveTimerBanner
          task={activeTask}
          nowMs={nowMs}
          busy={busyTaskId === activeTask.id}
          onStop={handleStopTimer}
        />
      )}

      {/* Top Navigation */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                <Clock3 className="w-4 h-4" />
              </div>
              <span className="font-bold text-slate-900 tracking-tight">TaskFlow</span>
            </div>

            <nav className="hidden sm:flex items-center gap-1" aria-label="Primary navigation">
              <button
                type="button"
                onClick={() => setActiveTab('tasks')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === 'tasks'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <CheckSquare className="w-4 h-4" />
                Tasks
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('summary')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === 'summary'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                Daily Summary
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('logs')}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  activeTab === 'logs'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <History className="w-4 h-4" />
                Time Logs
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:block text-right">
              <p className="text-xs font-semibold text-slate-900">{user.name}</p>
              <p className="text-[11px] text-slate-500">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log out
            </button>
          </div>
        </div>

        {/* Mobile navigation */}
        <div className="sm:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-2">
          {(['tasks', 'summary', 'logs'] as ActiveTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                activeTab === tab
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab === 'summary' ? 'Daily Summary' : tab === 'logs' ? 'Time Logs' : 'Tasks'}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {bannerError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700 flex items-center justify-between"
          >
            <span>{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'tasks' && (
          <div className="space-y-6">
            <TaskCaptureForm onCreated={handleTaskCreated} />

            {/* Filter & Search Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['All', 'Pending', 'In Progress', 'Completed'] as StatusFilter[]).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      statusFilter === status
                        ? 'bg-slate-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {status} ({counts[status]})
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tasks..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Task List */}
            {tasksLoading && tasks.length === 0 ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredTasks.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
                <p className="text-sm font-semibold text-slate-800">No tasks match this view</p>
                <p className="text-xs text-slate-500 mt-1">
                  {tasks.length === 0
                    ? 'Add your first task above using natural language.'
                    : 'Try clearing your search or switching status filters.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    nowMs={nowMs}
                    busy={busyTaskId === task.id}
                    onStartTimer={handleStartTimer}
                    onStopTimer={handleStopTimer}
                    onUpdate={handleUpdateTask}
                    onDelete={handleDeleteTask}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'summary' && <DailySummaryView refreshTrigger={refreshCounter} />}

        {activeTab === 'logs' && (
          <TimeLogsView
            tasks={tasks}
            nowMs={nowMs}
            refreshTrigger={refreshCounter}
            onLogsChanged={() => void loadTasks()}
          />
        )}
      </main>
    </div>
  );
}

export default App;
