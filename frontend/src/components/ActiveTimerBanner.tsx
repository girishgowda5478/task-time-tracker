import { useState } from 'react';
import { Square, Timer } from 'lucide-react';
import type { Task } from '../types/api';
import { formatClockTimer, getElapsedSeconds } from '../utils/format';

interface ActiveTimerBannerProps {
  task: Task;
  nowMs: number;
  busy: boolean;
  onStop: (taskId: string, note?: string) => Promise<void>;
}

export function ActiveTimerBanner({ task, nowMs, busy, onStop }: ActiveTimerBannerProps) {
  const [note, setNote] = useState(task.activeLog?.note ?? '');

  if (!task.activeLog) return null;

  const elapsed = getElapsedSeconds(task.activeLog.startedAt, nowMs);

  return (
    <div className="bg-emerald-950 text-white border-b border-emerald-900">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
          </span>
          <Timer className="w-4 h-4 text-emerald-300 shrink-0" />
          <div className="min-w-0">
            <span className="text-xs text-emerald-300 font-medium uppercase tracking-wider mr-2">
              Tracking Now
            </span>
            <span className="text-sm font-semibold truncate">{task.title}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Session note (optional)..."
            className="hidden md:block w-56 rounded-lg bg-emerald-900/70 border border-emerald-700 px-2.5 py-1 text-xs text-white placeholder:text-emerald-300/70 focus:outline-none focus:border-emerald-400"
          />
          <span className="font-mono tabular-nums text-base font-bold text-emerald-200 bg-emerald-900/80 px-3 py-1 rounded-lg border border-emerald-800">
            {formatClockTimer(elapsed)}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onStop(task.id, note.trim() ? note : undefined)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            Stop
          </button>
        </div>
      </div>
    </div>
  );
}
