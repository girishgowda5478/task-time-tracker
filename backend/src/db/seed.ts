import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { DbClient } from './client.js';

export const DEMO_CREDENTIALS = {
  name: 'Alex Morgan',
  email: 'demo@taskflow.app',
  password: 'DemoPass123!',
};

/**
 * Seeds a realistic demo account with sample tasks and today's time logs
 * if the demo user does not already exist.
 */
export async function seedDemoUser(db: DbClient): Promise<void> {
  const existing = await db.queryOne<{ id: string }>(
    'SELECT id FROM users WHERE email = $1',
    [DEMO_CREDENTIALS.email]
  );
  if (existing) {
    return;
  }

  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();
  const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();

  const userId = crypto.randomUUID();
  const passwordHash = await bcrypt.hash(DEMO_CREDENTIALS.password, 10);

  await db.transaction(async (tx) => {
    await tx.execute(
      `INSERT INTO users (id, name, email, password_hash, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, DEMO_CREDENTIALS.name, DEMO_CREDENTIALS.email, passwordHash, hoursAgo(48)]
    );

    const task1Id = crypto.randomUUID();
    const task2Id = crypto.randomUUID();
    const task3Id = crypto.randomUUID();
    const task4Id = crypto.randomUUID();

    await tx.execute(
      `INSERT INTO tasks (id, user_id, raw_input, title, description, status, ai_enhanced, completed_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        task1Id,
        userId,
        'follow up with designer',
        'Follow up with UI Designer',
        'Send a Slack message to confirm wireframe delivery status and review component spacing.',
        'Completed',
        1,
        hoursAgo(2),
        hoursAgo(6),
        hoursAgo(2),
      ]
    );

    await tx.execute(
      `INSERT INTO tasks (id, user_id, raw_input, title, description, status, ai_enhanced, completed_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        task2Id,
        userId,
        'build auth middleware and token tests',
        'Implement Auth Middleware & Token Validation',
        'Verify JWT cookie/bearer parsing, enforce ownership checks on all endpoints, and add automated tests.',
        'In Progress',
        1,
        null,
        hoursAgo(5),
        minutesAgo(35),
      ]
    );

    await tx.execute(
      `INSERT INTO tasks (id, user_id, raw_input, title, description, status, ai_enhanced, completed_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        task3Id,
        userId,
        'prepare sprint demo notes',
        'Prepare Sprint Demo Notes',
        'Outline key deliverables, live timer walkthrough, and known follow-up items for stakeholders.',
        'Pending',
        1,
        null,
        hoursAgo(3),
        hoursAgo(3),
      ]
    );

    await tx.execute(
      `INSERT INTO tasks (id, user_id, raw_input, title, description, status, ai_enhanced, completed_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        task4Id,
        userId,
        'review pull request for api error handling',
        'Review PR: API Error Handling',
        'Check centralized error responses, status codes, and Zod validation feedback across routes.',
        'Completed',
        0,
        minutesAgo(95),
        hoursAgo(4),
        minutesAgo(95),
      ]
    );

    await tx.execute(
      `INSERT INTO time_logs (id, task_id, user_id, started_at, ended_at, duration_seconds, note, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        crypto.randomUUID(),
        task1Id,
        userId,
        hoursAgo(3),
        hoursAgo(2.25),
        2700,
        'Synced on Figma handoff and responsive breakpoints',
        hoursAgo(3),
      ]
    );

    await tx.execute(
      `INSERT INTO time_logs (id, task_id, user_id, started_at, ended_at, duration_seconds, note, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        crypto.randomUUID(),
        task4Id,
        userId,
        hoursAgo(2),
        minutesAgo(95),
        1500,
        'Reviewed validation middleware edge cases',
        hoursAgo(2),
      ]
    );

    await tx.execute(
      `INSERT INTO time_logs (id, task_id, user_id, started_at, ended_at, duration_seconds, note, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        crypto.randomUUID(),
        task2Id,
        userId,
        minutesAgo(75),
        minutesAgo(35),
        2400,
        'Completed ownership guard and route protection',
        minutesAgo(75),
      ]
    );
  });
}
