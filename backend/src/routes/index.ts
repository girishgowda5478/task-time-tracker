import { Router } from 'express';
import type { EnvConfig } from '../config/env.js';
import { AuthController } from '../controllers/auth.controller.js';
import { SummaryController } from '../controllers/summary.controller.js';
import { TaskController } from '../controllers/task.controller.js';
import { TimeLogController } from '../controllers/timeLog.controller.js';
import type { DbClient } from '../db/client.js';
import { createAuthMiddleware } from '../middleware/auth.js';
import { AuthService } from '../services/auth.service.js';
import { SummaryService } from '../services/summary.service.js';
import { TaskService } from '../services/task.service.js';
import { TimeLogService } from '../services/timeLog.service.js';
import { createAuthRouter } from './auth.routes.js';
import { createSummaryRouter } from './summary.routes.js';
import { createTaskRouter } from './task.routes.js';
import { createTimeLogRouter } from './timeLog.routes.js';

export function createApiRouter(db: DbClient, env: EnvConfig): Router {
  const router = Router();

  const requireAuth = createAuthMiddleware(db, env);

  const authService = new AuthService(db, env);
  const taskService = new TaskService(db, env);
  const timeLogService = new TimeLogService(db);
  const summaryService = new SummaryService(db, taskService);

  const authController = new AuthController(authService, env);
  const taskController = new TaskController(taskService, timeLogService, env);
  const timeLogController = new TimeLogController(timeLogService);
  const summaryController = new SummaryController(summaryService);

  router.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', dialect: db.dialect, timestamp: new Date().toISOString() });
  });

  router.use('/auth', createAuthRouter(authController, requireAuth));
  router.use('/tasks', createTaskRouter(taskController, requireAuth));
  router.use('/time-logs', createTimeLogRouter(timeLogController, requireAuth));
  router.use('/summary', createSummaryRouter(summaryController, requireAuth));

  return router;
}
