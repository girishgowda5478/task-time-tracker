import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock3, Layers, ListTodo, RefreshCw } from 'lucide-react';
import { ApiError, api } from '../api/client';
import type { DailySummary } from '../types/api';
import { formatDuration, getLocalTodayString } from '../utils/format';

interface DailySummaryViewProps {
  refreshTrigger: number;
}

export function DailySummaryView({ refreshTrigger }: DailySummaryViewProps) {
  const [date, setDate] = useState(getLocalTodayString);
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = async (selectedDate: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.summary.daily(selectedDate);
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load daily summary.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSummary(date);
  }, [date, refreshTrigger]);

  const maxTaskSeconds =
    summary?.tasksWorkedOn.reduce((max, t) => Math.max(max, t.trackedSecondsToday), 0) || 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Daily Productivity Summary</h2>
          <p className="text-sm text-slate-500">
            Overview of tracked focus time, completed milestones, and open tasks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              aria-label="Summary date"
              value={date}
              onChange={(e) => setDate(e.target.value || getLocalTodayString())}
              className="rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadSummary(date)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading && !summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : summary ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
                <span>Total Time Tracked</span>
                <Clock3 className="w-4 h-4 text-indigo-600" />
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                {formatDuration(summary.totalTrackedSecondsToday)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Logged on {summary.date}</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
                <span>Tasks Worked On</span>
                <Layers className="w-4 h-4 text-sky-600" />
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                {summary.tasksWorkedOnCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">With active or logged sessions</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
                <span>Completed Tasks</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="mt-3 text-2xl font-bold text-emerald-700 tabular-nums">
                {summary.completedTasksCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">Finished on {summary.date}</p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wide">
                <span>In Progress / Pending</span>
                <ListTodo className="w-4 h-4 text-amber-600" />
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                {summary.inProgressTasksCount + summary.pendingTasksCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary.inProgressTasksCount} in progress · {summary.pendingTasksCount} pending
              </p>
            </div>
          </div>

          {/* Time Breakdown */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 mb-4">
              Tasks Worked On ({summary.date})
            </h3>
            {summary.tasksWorkedOn.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                No time has been tracked on {summary.date} yet. Start a task timer to see your breakdown.
              </p>
            ) : (
              <div className="space-y-3.5">
                {summary.tasksWorkedOn.map((item) => {
                  const pct = Math.max(
                    6,
                    Math.round((item.trackedSecondsToday / maxTaskSeconds) * 100)
                  );
                  return (
                    <div key={item.taskId} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-slate-900 truncate">{item.title}</span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 shrink-0">
                            {item.status}
                          </span>
                          {item.hasActiveTimer && (
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 shrink-0">
                              Live
                            </span>
                          )}
                        </div>
                        <span className="font-mono tabular-nums font-semibold text-slate-700 shrink-0">
                          {formatDuration(item.trackedSecondsToday)}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            item.status === 'Completed' ? 'bg-emerald-500' : 'bg-indigo-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Completed vs Open Tasks */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Completed Tasks ({summary.completedTasks.length})
              </h3>
              {summary.completedTasks.length === 0 ? (
                <p className="text-sm text-slate-500 py-3">No tasks completed on {summary.date}.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {summary.completedTasks.map((task) => (
                    <li key={task.id} className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-sm text-slate-700 font-medium truncate">{task.title}</span>
                      <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                        {formatDuration(task.totalTrackedSeconds)} total
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                <ListTodo className="w-4 h-4 text-amber-600" />
                Still In Progress or Pending ({summary.unfinishedTasks.length})
              </h3>
              {summary.unfinishedTasks.length === 0 ? (
                <p className="text-sm text-slate-500 py-3">All tasks are completed!</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {summary.unfinishedTasks.map((task) => (
                    <li key={task.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold shrink-0 ${
                            task.status === 'In Progress'
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {task.status}
                        </span>
                        <span className="text-sm text-slate-800 font-medium truncate">
                          {task.title}
                        </span>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                        {formatDuration(task.totalTrackedSeconds)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
