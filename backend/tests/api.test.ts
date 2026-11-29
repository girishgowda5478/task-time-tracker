import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import type { EnvConfig } from '../src/config/env.js';
import { createDbClient, type DbClient } from '../src/db/client.js';
import { initializeSchema } from '../src/db/schema.js';

const testEnv: EnvConfig = {
  port: 0,
  nodeEnv: 'test',
  isProduction: false,
  jwtSecret: 'test-jwt-secret-key-at-least-32-chars',
  jwtExpiresIn: '1h',
  sqlitePath: ':memory:',
  clientOrigins: ['http://localhost:5173'],
  seedDemoUser: false,
};

describe('TaskFlow REST API', () => {
  let db: DbClient;
  let app: ReturnType<typeof createApp>;

  before(async () => {
    db = await createDbClient({ sqlitePath: ':memory:' });
    await initializeSchema(db);
    app = createApp(db, testEnv);
  });

  after(async () => {
    await db.close();
  });

  it('returns health status', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.dialect, 'sqlite');
  });

  it('rejects unauthenticated requests to protected endpoints', async () => {
    const tasksRes = await request(app).get('/api/tasks');
    assert.equal(tasksRes.status, 401);

    const logsRes = await request(app).get('/api/time-logs');
    assert.equal(logsRes.status, 401);

    const summaryRes = await request(app).get('/api/summary/daily');
    assert.equal(summaryRes.status, 401);
  });

  it('supports signup, login, me, and logout with httpOnly cookies', async () => {
    const agent = request.agent(app);

    const signupRes = await agent.post('/api/auth/signup').send({
      name: 'Alice Tester',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    assert.equal(signupRes.status, 201);
    assert.equal(signupRes.body.user.email, 'alice@example.com');
    assert.ok(signupRes.body.token);

    // Duplicate email rejected
    const dupRes = await request(app).post('/api/auth/signup').send({
      name: 'Alice Duplicate',
      email: 'alice@example.com',
      password: 'Password123!',
    });
    assert.equal(dupRes.status, 409);

    const meRes = await agent.get('/api/auth/me');
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.name, 'Alice Tester');

    const logoutRes = await agent.post('/api/auth/logout');
    assert.equal(logoutRes.status, 200);

    const afterLogoutMe = await agent.get('/api/auth/me');
    assert.equal(afterLogoutMe.status, 401);

    // Wrong password rejected
    const badLogin = await agent.post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword!',
    });
    assert.equal(badLogin.status, 401);

    // Valid login succeeds
    const goodLogin = await agent.post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    assert.equal(goodLogin.status, 200);
    assert.equal(goodLogin.body.user.email, 'alice@example.com');
  });

  it('enforces strict user isolation across tasks and time logs', async () => {
    const userA = request.agent(app);
    const userB = request.agent(app);

    await userA.post('/api/auth/signup').send({
      name: 'User A',
      email: 'usera@example.com',
      password: 'Password123!',
    });
    await userB.post('/api/auth/signup').send({
      name: 'User B',
      email: 'userb@example.com',
      password: 'Password123!',
    });

    const createRes = await userA.post('/api/tasks').send({
      rawInput: 'follow up with designer',
      useAi: true,
    });
    assert.equal(createRes.status, 201);
    const taskId = createRes.body.task.id as string;
    assert.equal(createRes.body.task.title, 'Follow up with UI Designer');
    assert.equal(createRes.body.task.aiEnhanced, true);

    // User B cannot see User A's task in list
    const listB = await userB.get('/api/tasks');
    assert.equal(listB.status, 200);
    assert.equal(listB.body.tasks.length, 0);

    // User B cannot get, update, start timer, or delete User A's task
    const getB = await userB.get(`/api/tasks/${taskId}`);
    assert.equal(getB.status, 403);

    const patchB = await userB.patch(`/api/tasks/${taskId}`).send({ status: 'Completed' });
    assert.equal(patchB.status, 403);

    const startB = await userB.post(`/api/tasks/${taskId}/timer/start`);
    assert.equal(startB.status, 403);

    const deleteB = await userB.delete(`/api/tasks/${taskId}`);
    assert.equal(deleteB.status, 403);

    // User A starts timer, User B cannot delete User A's time log
    const startA = await userA.post(`/api/tasks/${taskId}/timer/start`).send({ note: 'Initial sync' });
    assert.equal(startA.status, 201);
    const logId = startA.body.timeLog.id as string;

    const delLogB = await userB.delete(`/api/time-logs/${logId}`);
    assert.equal(delLogB.status, 403);
  });

  it('handles AI enhancement, task CRUD, real-time timers, and daily summary', async () => {
    const user = request.agent(app);
    await user.post('/api/auth/signup').send({
      name: 'Timer User',
      email: 'timer@example.com',
      password: 'Password123!',
    });

    // 1. AI enhance preview
    const enhanceRes = await user.post('/api/tasks/enhance').send({
      input: 'follow up with designer',
    });
    assert.equal(enhanceRes.status, 200);
    assert.equal(enhanceRes.body.suggestion.title, 'Follow up with UI Designer');
    assert.ok(enhanceRes.body.suggestion.description.includes('wireframe'));

    // 2. Create two tasks
    const t1Res = await user.post('/api/tasks').send({
      rawInput: 'build REST API endpoints',
      useAi: true,
    });
    assert.equal(t1Res.status, 201);
    const task1Id = t1Res.body.task.id as string;

    const t2Res = await user.post('/api/tasks').send({
      rawInput: 'prepare release checklist',
      title: 'Prepare Release Checklist',
      description: 'Verify env variables and deployment health check',
      status: 'Pending',
    });
    assert.equal(t2Res.status, 201);
    const task2Id = t2Res.body.task.id as string;

    // 3. Start timer on task1 (auto-transitions Pending -> In Progress)
    const start1 = await user.post(`/api/tasks/${task1Id}/timer/start`);
    assert.equal(start1.status, 201);
    assert.equal(start1.body.task.status, 'In Progress');
    assert.equal(start1.body.timeLog.isActive, true);

    // Starting timer again on same task returns 409
    const dupStart1 = await user.post(`/api/tasks/${task1Id}/timer/start`);
    assert.equal(dupStart1.status, 409);

    // 4. Starting timer on task2 auto-stops task1's active timer
    const start2 = await user.post(`/api/tasks/${task2Id}/timer/start`);
    assert.equal(start2.status, 201);
    assert.equal(start2.body.stoppedPreviousLogId, start1.body.timeLog.id);

    // 5. Stop timer on task2
    const stop2 = await user.post(`/api/tasks/${task2Id}/timer/stop`).send({ note: 'Finished checklist' });
    assert.equal(stop2.status, 200);
    assert.equal(stop2.body.timeLog.isActive, false);
    assert.equal(stop2.body.timeLog.note, 'Finished checklist');

    // 6. Add manual time log (1800 seconds = 30m) on task1
    const now = Date.now();
    const manualRes = await user.post('/api/time-logs').send({
      taskId: task1Id,
      startedAt: new Date(now - 1800_000).toISOString(),
      endedAt: new Date(now).toISOString(),
      note: 'Deep work block',
    });
    assert.equal(manualRes.status, 201);
    assert.equal(manualRes.body.timeLog.durationSeconds, 1800);

    // 7. Complete task2
    const completeRes = await user.patch(`/api/tasks/${task2Id}`).send({ status: 'Completed' });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.task.status, 'Completed');
    assert.ok(completeRes.body.task.completedAt);

    // 8. Check daily summary
    const summaryRes = await user.get('/api/summary/daily');
    assert.equal(summaryRes.status, 200);
    const summary = summaryRes.body.summary;
    assert.equal(summary.tasksWorkedOnCount, 2);
    assert.equal(summary.completedTasksCount, 1);
    assert.equal(summary.inProgressTasksCount, 1);
    assert.equal(summary.pendingTasksCount, 0);
    assert.ok(summary.totalTrackedSecondsToday >= 1800);

    // 9. List time logs filtered by task
    const logsRes = await user.get(`/api/time-logs?taskId=${task1Id}`);
    assert.equal(logsRes.status, 200);
    assert.equal(logsRes.body.timeLogs.length, 2);

    // 10. Delete task2 and verify cascade
    const delRes = await user.delete(`/api/tasks/${task2Id}`);
    assert.equal(delRes.status, 200);
    const getDeleted = await user.get(`/api/tasks/${task2Id}`);
    assert.equal(getDeleted.status, 404);
  });

  it('returns 400 validation errors for invalid payloads', async () => {
    const user = request.agent(app);
    await user.post('/api/auth/signup').send({
      name: 'Val User',
      email: 'val@example.com',
      password: 'Password123!',
    });

    const badTask = await user.post('/api/tasks').send({ rawInput: '' });
    assert.equal(badTask.status, 400);
    assert.equal(badTask.body.error.code, 'BAD_REQUEST');

    const badStatus = await user.patch('/api/tasks/not-a-uuid').send({ status: 'Invalid' });
    assert.equal(badStatus.status, 400);
  });
});
