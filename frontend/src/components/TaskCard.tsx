import { useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  Pencil,
  Play,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { Task, TaskStatus } from '../types/api';
import { formatClockTimer, formatDuration, getElapsedSeconds } from '../utils/format';

interface TaskCardProps {
  task: Task;
  nowMs: number;
  busy: boolean;
  onStartTimer: (taskId: string) => Promise<void>;
  onStopTimer: (taskId: string) => Promise<void>;
  onUpdate: (
    taskId: string,
    patch: { title?: string; description?: string; status?: TaskStatus }
  ) => Promise<void>;
  onDelete: (taskId: string) => Promise<void>;
}

const STATUS_STYLES: Record<TaskStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  'In Progress': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function TaskCard({
  task,
  nowMs,
  busy,
  onStartTimer,
  onStopTimer,
  onUpdate,
  onDelete,
}: TaskCardProps) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editTitle, setEditTitle] = useState(task.title);
  const [editDescription, setEditDescription] = useState(task.description);
  const [editStatus, setEditStatus] = useState<TaskStatus>(task.status);

  const isTracking = Boolean(task.activeLog);
  const activeElapsed = task.activeLog ? getElapsedSeconds(task.activeLog.startedAt, nowMs) : 0;
  // Server totalTrackedSeconds already included elapsed at fetch time; compute live total reliably:
  const baseCompletedSeconds = task.activeLog
    ? Math.max(0, task.totalTrackedSeconds - task.activeLog.durationSeconds)
    : task.totalTrackedSeconds;
  const liveTotalSeconds = baseCompletedSeconds + activeElapsed;

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    await onUpdate(task.id, {
      title: editTitle.trim(),
      description: editDescription.trim(),
      status: editStatus,
    });
    setEditing(false);
  };

  const openEdit = () => {
    setEditTitle(task.title);
    setEditDescription(task.description);
    setEditStatus(task.status);
    setEditing(true);
    setConfirmDelete(false);
  };

  if (editing) {
    return (
      <form
        onSubmit={handleSaveEdit}
        className="bg-white rounded-2xl border-2 border-indigo-200 shadow-xs p-4 sm:p-5 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Title
            </label>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Status
            </label>
            <select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
            Description
          </label>
          <textarea
            rows={2}
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Save Changes
          </button>
        </div>
      </form>
    );
  }

  return (
    <div
      className={`bg-white rounded-2xl border transition-all p-4 sm:p-5 ${
        isTracking
          ? 'border-emerald-400 ring-2 ring-emerald-500/15 shadow-sm'
          : 'border-slate-200 hover:border-slate-300 shadow-xs'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        {/* Left: Task metadata & content */}
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={`Status for ${task.title}`}
              value={task.status}
              disabled={busy}
              onChange={(e) => void onUpdate(task.id, { status: e.target.value as TaskStatus })}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold focus:outline-none cursor-pointer ${STATUS_STYLES[task.status]}`}
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>

            {task.aiEnhanced && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50/80 border border-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                <Sparkles className="w-3 h-3" />
                AI Structured
              </span>
            )}

            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 tabular-nums">
              <Clock className="w-3 h-3 text-slate-500" />
              Total: {formatDuration(liveTotalSeconds)}
            </span>
          </div>

          <h3
            className={`text-base font-semibold leading-snug ${
              task.status === 'Completed' ? 'text-slate-500 line-through' : 'text-slate-900'
            }`}
          >
            {task.title}
          </h3>

          {task.description && (
            <p className="text-sm text-slate-600 leading-relaxed">{task.description}</p>
          )}

          {task.rawInput && task.rawInput.toLowerCase() !== task.title.toLowerCase() && (
            <p className="text-xs text-slate-400">
              Captured from: <span className="italic">&ldquo;{task.rawInput}&rdquo;</span>
            </p>
          )}
        </div>

        {/* Right: Timer & CRUD controls */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          {isTracking ? (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl pl-3 pr-1.5 py-1">
              <span className="font-mono tabular-nums text-sm font-bold text-emerald-800">
                {formatClockTimer(activeElapsed)}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onStopTimer(task.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onStartTimer(task.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Start
            </button>
          )}

          <button
            type="button"
            onClick={openEdit}
            disabled={busy}
            aria-label={`Edit ${task.title}`}
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
          </button>

          {confirmDelete ? (
            <div className="inline-flex items-center gap-1 rounded-xl bg-rose-50 border border-rose-200 p-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onDelete(task.id)}
                className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg px-2 py-1 text-xs font-medium text-slate-600 hover:bg-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              disabled={busy}
              aria-label={`Delete ${task.title}`}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
