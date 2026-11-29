import crypto from 'node:crypto';
import type { DbClient } from '../db/client.js';
import type { TaskRecord, TaskStatus, TimeLogDto, TimeLogRecord } from '../types/models.js';
import { getLocalDayBounds } from '../utils/date.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { mapTimeLogToDto } from './task.service.js';

interface JoinedTimeLogRow extends TimeLogRecord {
  task_title: string;
  task_status: TaskStatus;
}

export class TimeLogService {
  constructor(private readonly db: DbClient) {}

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

  private async ensureOwnedTimeLog(
    userId: string,
    logId: string,
    client: DbClient = this.db
  ): Promise<JoinedTimeLogRow> {
    const row = await client.queryOne<JoinedTimeLogRow>(
      `SELECT tl.id, tl.task_id, tl.user_id, tl.started_at, tl.ended_at, tl.duration_seconds, tl.note, tl.created_at,
              t.title AS task_title, t.status AS task_status
       FROM time_logs tl
       INNER JOIN tasks t ON t.id = tl.task_id
       WHERE tl.id = $1`,
      [logId]
    );
    if (!row) {
      throw notFound('Time log entry not found');
    }
    if (row.user_id !== userId) {
      throw forbidden('You do not have permission to access this time log');
    }
    return row;
  }

  async startTimer(
    userId: string,
    taskId: string,
    note = ''
  ): Promise<{ timeLog: TimeLogDto; stoppedPreviousLogId: string | null }> {
    return this.db.transaction(async (tx) => {
      const task = await this.ensureOwnedTask(userId, taskId, tx);
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();

      const activeLog = await tx.queryOne<TimeLogRecord>(
        `SELECT id, task_id, user_id, started_at, ended_at, duration_seconds, note, created_at
         FROM time_logs
         WHERE user_id = $1 AND ended_at IS NULL`,
        [userId]
      );

      let stoppedPreviousLogId: string | null = null;
      if (activeLog) {
        if (activeLog.task_id === taskId) {
          throw conflict('A timer is already running for this task');
        }
        const prevDuration = Math.max(
          0,
          Math.floor((nowMs - new Date(activeLog.started_at).getTime()) / 1000)
        );
        await tx.execute(
          `UPDATE time_logs SET ended_at = $1, duration_seconds = $2 WHERE id = $3`,
          [nowIso, prevDuration, activeLog.id]
        );
        stoppedPreviousLogId = activeLog.id;
      }

      const newLogId = crypto.randomUUID();
      await tx.execute(
        `INSERT INTO time_logs (id, task_id, user_id, started_at, ended_at, duration_seconds, note, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [newLogId, taskId, userId, nowIso, null, 0, note.trim(), nowIso]
      );

      const nextStatus: TaskStatus = task.status === 'Pending' ? 'In Progress' : task.status;
      await tx.execute(
        `UPDATE tasks SET status = $1, updated_at = $2 WHERE id = $3 AND user_id = $4`,
        [nextStatus, nowIso, taskId, userId]
      );

      const created = await this.ensureOwnedTimeLog(userId, newLogId, tx);
      return {
        timeLog: mapTimeLogToDto(created),
        stoppedPreviousLogId,
      };
    });
  }

  async stopTimer(userId: string, taskId: string, note?: string): Promise<TimeLogDto> {
    return this.db.transaction(async (tx) => {
      await this.ensureOwnedTask(userId, taskId, tx);

      const activeLog = await tx.queryOne<TimeLogRecord>(
        `SELECT id, task_id, user_id, started_at, ended_at, duration_seconds, note, created_at
         FROM time_logs
         WHERE user_id = $1 AND task_id = $2 AND ended_at IS NULL`,
        [userId, taskId]
      );

      if (!activeLog) {
        throw conflict('No active timer is currently running for this task');
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const durationSeconds = Math.max(
        0,
        Math.floor((nowMs - new Date(activeLog.started_at).getTime()) / 1000)
      );
      const nextNote = note !== undefined ? note.trim() : activeLog.note;

      await tx.execute(
        `UPDATE time_logs
         SET ended_at = $1, duration_seconds = $2, note = $3
         WHERE id = $4 AND user_id = $5`,
        [nowIso, durationSeconds, nextNote, activeLog.id, userId]
      );

      await tx.execute(
        `UPDATE tasks SET updated_at = $1 WHERE id = $2 AND user_id = $3`,
        [nowIso, taskId, userId]
      );

      const updated = await this.ensureOwnedTimeLog(userId, activeLog.id, tx);
      return mapTimeLogToDto(updated);
    });
  }

  async listTimeLogs(
    userId: string,
    filters: { taskId?: string; date?: string; tzOffset?: number }
  ): Promise<TimeLogDto[]> {
    const clauses: string[] = ['tl.user_id = $1'];
    const params: unknown[] = [userId];

    if (filters.taskId) {
      params.push(filters.taskId);
      clauses.push(`tl.task_id = $${params.length}`);
    }

    if (filters.date) {
      const { startUtc, endUtc } = getLocalDayBounds(filters.date, filters.tzOffset ?? 0);
      params.push(endUtc.toISOString());
      const endParam = `$${params.length}`;
      params.push(startUtc.toISOString());
      const startParam = `$${params.length}`;
      clauses.push(`tl.started_at < ${endParam} AND (tl.ended_at IS NULL OR tl.ended_at > ${startParam})`);
    }

    const rows = await this.db.query<JoinedTimeLogRow>(
      `SELECT tl.id, tl.task_id, tl.user_id, tl.started_at, tl.ended_at, tl.duration_seconds, tl.note, tl.created_at,
              t.title AS task_title, t.status AS task_status
       FROM time_logs tl
       INNER JOIN tasks t ON t.id = tl.task_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY tl.started_at DESC`,
      params
    );

    return rows.map(mapTimeLogToDto);
  }

  async createManualTimeLog(
    userId: string,
    input: { taskId: string; startedAt: string; endedAt: string; note?: string }
  ): Promise<TimeLogDto> {
    await this.ensureOwnedTask(userId, input.taskId);

    const startMs = new Date(input.startedAt).getTime();
    const endMs = new Date(input.endedAt).getTime();
    if (endMs <= startMs) {
      throw badRequest('End time must be after start time');
    }

    const durationSeconds = Math.floor((endMs - startMs) / 1000);
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();

    await this.db.execute(
      `INSERT INTO time_logs (id, task_id, user_id, started_at, ended_at, duration_seconds, note, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        id,
        input.taskId,
        userId,
        new Date(startMs).toISOString(),
        new Date(endMs).toISOString(),
        durationSeconds,
        (input.note ?? '').trim(),
        nowIso,
      ]
    );

    const created = await this.ensureOwnedTimeLog(userId, id);
    return mapTimeLogToDto(created);
  }

  async updateTimeLog(
    userId: string,
    logId: string,
    patch: { note?: string; startedAt?: string; endedAt?: string }
  ): Promise<TimeLogDto> {
    const existing = await this.ensureOwnedTimeLog(userId, logId);

    if (existing.ended_at === null && (patch.startedAt || patch.endedAt)) {
      throw badRequest('Stop the active timer before editing timestamps');
    }

    const nextStart = patch.startedAt ? new Date(patch.startedAt).toISOString() : existing.started_at;
    const nextEnd = patch.endedAt ? new Date(patch.endedAt).toISOString() : existing.ended_at;
    const nextNote = patch.note !== undefined ? patch.note.trim() : existing.note;

    let nextDuration = existing.duration_seconds;
    if (nextEnd !== null) {
      const startMs = new Date(nextStart).getTime();
      const endMs = new Date(nextEnd).getTime();
      if (endMs <= startMs) {
        throw badRequest('End time must be after start time');
      }
      nextDuration = Math.floor((endMs - startMs) / 1000);
    }

    await this.db.execute(
      `UPDATE time_logs
       SET started_at = $1, ended_at = $2, duration_seconds = $3, note = $4
       WHERE id = $5 AND user_id = $6`,
      [nextStart, nextEnd, nextDuration, nextNote, logId, userId]
    );

    const updated = await this.ensureOwnedTimeLog(userId, logId);
    return mapTimeLogToDto(updated);
  }

  async deleteTimeLog(userId: string, logId: string): Promise<void> {
    await this.ensureOwnedTimeLog(userId, logId);
    await this.db.execute('DELETE FROM time_logs WHERE id = $1 AND user_id = $2', [logId, userId]);
  }
}
