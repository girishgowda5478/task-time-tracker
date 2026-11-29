import type { NextFunction, Response } from 'express';
import type { EnvConfig } from '../config/env.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { enhanceTaskInput } from '../services/aiEnhance.service.js';
import type { TaskService } from '../services/task.service.js';
import type { TimeLogService } from '../services/timeLog.service.js';
import type { TaskStatus } from '../types/models.js';
import { unauthorized } from '../utils/errors.js';

export class TaskController {
  constructor(
    private readonly taskService: TaskService,
    private readonly timeLogService: TimeLogService,
    private readonly env: EnvConfig
  ) {}

  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const { status, search } = req.query as { status?: TaskStatus; search?: string };
      const tasks = await this.taskService.listTasks(req.user.id, { status, search });
      res.status(200).json({ tasks });
    } catch (error) {
      next(error);
    }
  };

  getById = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const { id } = req.params as { id: string };
      const task = await this.taskService.getTaskById(req.user.id, id);
      res.status(200).json({ task });
    } catch (error) {
      next(error);
    }
  };

  enhance = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const suggestion = await enhanceTaskInput(req.body.input, this.env);
      res.status(200).json({ suggestion });
    } catch (error) {
      next(error);
    }
  };

  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const task = await this.taskService.createTask(req.user.id, req.body);
      res.status(201).json({ task });
    } catch (error) {
      next(error);
    }
  };

  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const { id } = req.params as { id: string };
      const task = await this.taskService.updateTask(req.user.id, id, req.body);
      res.status(200).json({ task });
    } catch (error) {
      next(error);
    }
  };

  remove = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const { id } = req.params as { id: string };
      await this.taskService.deleteTask(req.user.id, id);
      res.status(200).json({ message: 'Task deleted successfully' });
    } catch (error) {
      next(error);
    }
  };

  startTimer = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const { id } = req.params as { id: string };
      const result = await this.timeLogService.startTimer(
        req.user.id,
        id,
        req.body?.note ?? ''
      );
      const task = await this.taskService.getTaskById(req.user.id, id);
      res.status(201).json({
        timeLog: result.timeLog,
        stoppedPreviousLogId: result.stoppedPreviousLogId,
        task,
      });
    } catch (error) {
      next(error);
    }
  };

  stopTimer = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const { id } = req.params as { id: string };
      const timeLog = await this.timeLogService.stopTimer(
        req.user.id,
        id,
        req.body?.note
      );
      const task = await this.taskService.getTaskById(req.user.id, id);
      res.status(200).json({ timeLog, task });
    } catch (error) {
      next(error);
    }
  };
}
