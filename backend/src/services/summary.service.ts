import type { DbClient } from '../db/client.js';
import type { DailySummaryDto, TaskRecord, TimeLogRecord } from '../types/models.js';
import { calculateOverlapSeconds, getLocalDayBounds } from '../utils/date.js';
import type { TaskService } from './task.service.js';

export class SummaryService {
  constructor(
    private readonly db: DbClient,
    private readonly taskService: TaskService
  ) {}

  async getDailySummary(
    userId: string,
    options: { date?: string; tzOffset?: number } = {}
  ): Promise<DailySummaryDto> {
    const { dateLabel, startUtc, endUtc } = getLocalDayBounds(options.date, options.tzOffset ?? 0);
    const now = new Date();

    const taskRows = await this.db.query<TaskRecord>(
      `SELECT id, user_id, raw_input, title, description, status, ai_enhanced, completed_at, created_at, updated_at
       FROM tasks
       WHERE user_id = $1
       ORDER BY updated_at DESC`,
      [userId]
    );

    const hydratedTasks = await this.taskService.hydrateTasks(taskRows, userId);

    const overlappingLogs = await this.db.query<TimeLogRecord>(
      `SELECT id, task_id, user_id, started_at, ended_at, duration_seconds, note, created_at
       FROM time_logs
       WHERE user_id = $1
         AND started_at < $2
         AND (ended_at IS NULL OR ended_at > $3)`,
      [userId, endUtc.toISOString(), startUtc.toISOString()]
    );

    const todaySecondsByTask = new Map<string, number>();
    const activeByTask = new Set<string>();
    let totalTrackedSecondsToday = 0;

    for (const log of overlappingLogs) {
      const overlap = calculateOverlapSeconds(
        log.started_at,
        log.ended_at,
        startUtc,
        endUtc,
        now
      );
      totalTrackedSecondsToday += overlap;
      todaySecondsByTask.set(log.task_id, (todaySecondsByTask.get(log.task_id) ?? 0) + overlap);
      if (log.ended_at === null) {
        activeByTask.add(log.task_id);
      }
    }

    const startMs = startUtc.getTime();
    const endMs = endUtc.getTime();
    const isInTodayWindow = (iso: string | null) => {
      if (!iso) return false;
      const ms = new Date(iso).getTime();
      return ms >= startMs && ms < endMs;
    };

    const tasksWorkedOn = hydratedTasks
      .filter((task) => todaySecondsByTask.has(task.id) || activeByTask.has(task.id))
      .map((task) => ({
        taskId: task.id,
        title: task.title,
        status: task.status,
        trackedSecondsToday: todaySecondsByTask.get(task.id) ?? 0,
        totalTrackedSeconds: task.totalTrackedSeconds,
        hasActiveTimer: activeByTask.has(task.id),
      }))
      .sort((a, b) => b.trackedSecondsToday - a.trackedSecondsToday);

    const completedTasks = hydratedTasks.filter(
      (task) =>
        task.status === 'Completed' &&
        (isInTodayWindow(task.completedAt) || todaySecondsByTask.has(task.id))
    );

    const unfinishedTasks = hydratedTasks.filter(
      (task) => task.status === 'In Progress' || task.status === 'Pending'
    );

    const inProgressTasksCount = unfinishedTasks.filter((t) => t.status === 'In Progress').length;
    const pendingTasksCount = unfinishedTasks.filter((t) => t.status === 'Pending').length;

    return {
      date: dateLabel,
      totalTrackedSecondsToday,
      tasksWorkedOnCount: tasksWorkedOn.length,
      completedTasksCount: completedTasks.length,
      inProgressTasksCount,
      pendingTasksCount,
      tasksWorkedOn,
      completedTasks,
      unfinishedTasks,
    };
  }
}
