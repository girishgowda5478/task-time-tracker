import { useEffect, useState, type FormEvent } from 'react';
import { Clock, Plus, Trash2, X } from 'lucide-react';
import { ApiError, api } from '../api/client';
import type { Task, TimeLog } from '../types/api';
import {
  formatClockTimer,
  formatDateShort,
  formatDuration,
  formatTimeStamp,
  getElapsedSeconds,
} from '../utils/format';

interface TimeLogsViewProps {
  tasks: Task[];
  nowMs: number;
  refreshTrigger: number;
  onLogsChanged: () => void;
}

export function TimeLogsView({
  tasks,
  nowMs,
  refreshTrigger,
  onLogsChanged,
}: TimeLogsViewProps) {
  const [logs, setLogs] = useState<TimeLog[]>([]);
  const [filterTaskId, setFilterTaskId] = useState<string>('');
  const [filterDate, setFilterDate] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showManualForm, setShowManualForm] = useState(false);
  const [manualTaskId, setManualTaskId] = useState('');
  const [manualMinutes, setManualMinutes] = useState('30');
  const [manualNote, setManualNote] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.timeLogs.list({
        taskId: filterTaskId || undefined,
        date: filterDate || undefined,
      });
      setLogs(res.timeLogs);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load time logs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchLogs();
  }, [filterTaskId, filterDate, refreshTrigger]);

  useEffect(() => {
    if (!manualTaskId && tasks.length > 0) {
      setManualTaskId(tasks[0].id);
    }
  }, [tasks, manualTaskId]);

  const handleDeleteLog = async (id: string) => {
    try {
      await api.timeLogs.remove(id);
      setLogs((prev) => prev.filter((l) => l.id !== id));
      onLogsChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete time log.');
    }
  };

  const handleManualCreate = async (e: FormEvent) => {
    e.preventDefault();
    const mins = Number(manualMinutes);
    if (!manualTaskId || !Number.isFinite(mins) || mins <= 0) {
      setError('Select a task and enter a positive duration in minutes.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const end = new Date();
      const start = new Date(end.getTime() - mins * 60_000);
      await api.timeLogs.create({
        taskId: manualTaskId,
        startedAt: start.toISOString(),
        endedAt: end.toISOString(),
        note: manualNote.trim(),
      });
      setManualNote('');
      setShowManualForm(false);
      await fetchLogs();
      onLogsChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save manual time log.');
    } finally {
      setSaving(false);
    }
  };

  const totalFilteredSeconds = logs.reduce((sum, log) => {
    return sum + (log.isActive ? getElapsedSeconds(log.startedAt, nowMs) : log.durationSeconds);
  }, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Time Logs</h2>
          <p className="text-sm text-slate-500">
            Complete history of tracked work sessions across all tasks.
          </p>
        </div>

        <button
          type="button"
          disabled={tasks.length === 0}
          onClick={() => setShowManualForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Log Time Manually
        </button>
      </div>

      {showManualForm && (
        <form
          onSubmit={handleManualCreate}
          className="bg-white rounded-2xl border border-indigo-200 p-4 sm:p-5 space-y-3 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Add Manual Time Entry</h3>
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Task</label>
              <select
                value={manualTaskId}
                onChange={(e) => setManualTaskId(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              >
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                required
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Session Note
              </label>
              <input
                type="text"
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                placeholder="Optional note..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Time Log'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter logs by task"
            value={filterTaskId}
            onChange={(e) => setFilterTaskId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
          >
            <option value="">All Tasks</option>
            {tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Filter logs by date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
          />

          {(filterTaskId || filterDate) && (
            <button
              type="button"
              onClick={() => {
                setFilterTaskId('');
                setFilterDate('');
              }}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="inline-flex items-center gap-2 text-sm text-slate-600">
          <Clock className="w-4 h-4 text-slate-400" />
          <span>Showing {logs.length} sessions ·</span>
          <strong className="text-slate-900 tabular-nums">
            {formatDuration(totalFilteredSeconds)}
          </strong>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Logs table/list */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading time logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No time logs found. Start a timer on any task to record your first session.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => {
              const duration = log.isActive
                ? getElapsedSeconds(log.startedAt, nowMs)
                : log.durationSeconds;
              return (
                <div
                  key={log.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {log.taskTitle || 'Untitled Task'}
                      </span>
                      {log.isActive && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Running
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                      <span>{formatDateShort(log.startedAt)}</span>
                      <span>·</span>
                      <span>
                        {formatTimeStamp(log.startedAt)} –{' '}
                        {log.endedAt ? formatTimeStamp(log.endedAt) : 'Now'}
                      </span>
                      {log.note && (
                        <>
                          <span>·</span>
                          <span className="text-slate-600">{log.note}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`font-mono tabular-nums text-sm font-semibold px-2.5 py-1 rounded-lg ${
                        log.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {log.isActive ? formatClockTimer(duration) : formatDuration(duration)}
                    </span>

                    <button
                      type="button"
                      onClick={() => void handleDeleteLog(log.id)}
                      aria-label="Delete time log"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
