import crypto from 'node:crypto';
import type { EnvConfig } from '../config/env.js';
import type { DbClient } from '../db/client.js';
import type { TaskDto, TaskRecord, TaskStatus, TimeLogDto, TimeLogRecord } from '../types/models.js';
import { forbidden, notFound } from '../utils/errors.js';
import { enhanceTaskInput } from './aiEnhance.service.js';

export function mapTimeLogToDto(
  row: TimeLogRecord & { task_title?: string; task_status?: TaskStatus }
): TimeLogDto {
  const isActive = row.ended_at === null;
  const elapsedSeconds = isActive
    ? Math.max(0, Math.floor((Date.now() - new Date(row.started_at).getTime()) / 1000))
    : Number(row.duration_seconds);

  return {
    id: row.id,
    taskId: row.task_id,
    ...(row.task_title !== undefined ? { taskTitle: row.task_title } : {}),
    ...(row.task_status !== undefined ? { taskStatus: row.task_status } : {}),
    userId: row.user_id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    durationSeconds: elapsedSeconds,
    isActive,
    note: row.note,
    createdAt: row.created_at,
  };
}

export class TaskService {
  constructor(
    private readonly db: DbClient,
    private readonly env: EnvConfig
  ) {}

  private async ensureOwnedTask(userId: string, taskId: string, client: DbClient = this.db): Promise<TaskRecord> {
    const task = await client.queryOne<TaskRecord>(
      `SELECT id, user_id, raw_input, title, description, status, ai_enhanced, completed_at, created_at, updated_at
       FROM tasks WHERE id = $1`,
      [taskId]
    );

    if (!task) {
      throw notFound('Task not found');
    }
    if (task.user_id !== userId) {
      throw forbidden('You do not have permission to access this task');
    }
    return task;
  }

  async hydrateTasks(tasks: TaskRecord[], userId: string, client: DbClient = this.db): Promise<TaskDto[]> {
    if (tasks.length === 0) return [];

    const logs = await client.query<TimeLogRecord>(
      `SELECT id, task_id, user_id, started_at, ended_at, duration_seconds, note, created_at
       FROM time_logs
       WHERE user_id = $1
       ORDER BY started_at DESC`,
      [userId]
    );

    const totalsByTask = new Map<string, number>();
    const activeByTask = new Map<string, TimeLogDto>();

    for (const log of logs) {
      const dto = mapTimeLogToDto(log);
      totalsByTask.set(log.task_id, (totalsByTask.get(log.task_id) ?? 0) + dto.durationSeconds);
      if (dto.isActive && !activeByTask.has(log.task_id)) {
        activeByTask.set(log.task_id, dto);
      }
    }

    return tasks.map((task) => ({
      id: task.id,
      userId: task.user_id,
      rawInput: task.raw_input,
      title: task.title,
      description: task.description,
      status: task.status,
      aiEnhanced: Boolean(task.ai_enhanced),
      totalTrackedSeconds: totalsByTask.get(task.id) ?? 0,
      activeLog: activeByTask.get(task.id) ?? null,
      completedAt: task.completed_at,
      createdAt: task.created_at,
      updatedAt: task.updated_at,
    }));
  }

  async listTasks(
    userId: string,
    filters: { status?: TaskStatus; search?: string }
  ): Promise<TaskDto[]> {
    const clauses: string[] = ['user_id = $1'];
    const params: unknown[] = [userId];

    if (filters.status) {
      params.push(filters.status);
      clauses.push(`status = $${params.length}`);
    }

    if (filters.search && filters.search.trim().length > 0) {
      const pattern = `%${filters.search.trim().toLowerCase()}%`;
      params.push(pattern);
      const pIdx = params.length;
      clauses.push(
        `(LOWER(title) LIKE $${pIdx} OR LOWER(description) LIKE $${pIdx} OR LOWER(raw_input) LIKE $${pIdx})`
      );
    }

    const rows = await this.db.query<TaskRecord>(
      `SELECT id, user_id, raw_input, title, description, status, ai_enhanced, completed_at, created_at, updated_at
       FROM tasks
       WHERE ${clauses.join(' AND ')}
       ORDER BY
         CASE status WHEN 'In Progress' THEN 0 WHEN 'Pending' THEN 1 ELSE 2 END,
         updated_at DESC`,
      params
    );

    return this.hydrateTasks(rows, userId);
  }

  async getTaskById(userId: string, taskId: string): Promise<TaskDto> {
    const task = await this.ensureOwnedTask(userId, taskId);
    const [hydrated] = await this.hydrateTasks([task], userId);
    return hydrated;
  }

  async createTask(
    userId: string,
    input: {
      rawInput: string;
      title?: string;
      description?: string;
      status?: TaskStatus;
      useAi?: boolean;
      aiEnhanced?: boolean;
    }
  ): Promise<TaskDto> {
    const rawInput = input.rawInput.trim();
    let title = input.title?.trim();
    let description = input.description?.trim() ?? '';
    let aiEnhanced = Boolean(input.aiEnhanced);

    if (input.useAi && (!title || !description)) {
      const suggestion = await enhanceTaskInput(rawInput, this.env);
      title = title || suggestion.title;
      description = description || suggestion.description;
      aiEnhanced = true;
    }

    if (!title) {
      title = rawInput.charAt(0).toUpperCase() + rawInput.slice(1);
    }

    const nowIso = new Date().toISOString();
    const status: TaskStatus = input.status ?? 'Pending';
    const completedAt = status === 'Completed' ? nowIso : null;
    const taskId = crypto.randomUUID();

    await this.db.execute(
      `INSERT INTO tasks (id, user_id, raw_input, title, description, status, ai_enhanced, completed_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [taskId, userId, rawInput, title, description, status, aiEnhanced ? 1 : 0, completedAt, nowIso, nowIso]
    );

    return this.getTaskById(userId, taskId);
  }

  async updateTask(
    userId: string,
    taskId: string,
    patch: { title?: string; description?: string; status?: TaskStatus }
  ): Promise<TaskDto> {
    return this.db.transaction(async (tx) => {
      const existing = await this.ensureOwnedTask(userId, taskId, tx);
      const nowIso = new Date().toISOString();

      const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
      const nextDescription =
        patch.description !== undefined ? patch.description.trim() : existing.description;
      const nextStatus = patch.status ?? existing.status;

      let nextCompletedAt = existing.completed_at;
      if (nextStatus === 'Completed' && existing.status !== 'Completed') {
        nextCompletedAt = nowIso;
      } else if (nextStatus !== 'Completed') {
        nextCompletedAt = null;
      }

      // If completing a task that currently has an active timer, finalize that timer automatically
      if (nextStatus === 'Completed') {
        const activeLog = await tx.queryOne<TimeLogRecord>(
          `SELECT id, started_at FROM time_logs
           WHERE task_id = $1 AND user_id = $2 AND ended_at IS NULL`,
          [taskId, userId]
        );
        if (activeLog) {
          const durationSeconds = Math.max(
            0,
            Math.floor((Date.now() - new Date(activeLog.started_at).getTime()) / 1000)
          );
          await tx.execute(
            `UPDATE time_logs SET ended_at = $1, duration_seconds = $2 WHERE id = $3`,
            [nowIso, durationSeconds, activeLog.id]
          );
        }
      }

      await tx.execute(
        `UPDATE tasks
         SET title = $1, description = $2, status = $3, completed_at = $4, updated_at = $5
         WHERE id = $6 AND user_id = $7`,
        [nextTitle, nextDescription, nextStatus, nextCompletedAt, nowIso, taskId, userId]
      );

      const updated = await this.ensureOwnedTask(userId, taskId, tx);
      const [hydrated] = await this.hydrateTasks([updated], userId, tx);
      return hydrated;
    });
  }

  async deleteTask(userId: string, taskId: string): Promise<void> {
    await this.ensureOwnedTask(userId, taskId);
    await this.db.execute('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [taskId, userId]);
  }
}
