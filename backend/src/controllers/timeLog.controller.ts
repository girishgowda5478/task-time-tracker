import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { TimeLogService } from '../services/timeLog.service.js';
import { unauthorized } from '../utils/errors.js';

export class TimeLogController {
  constructor(private readonly timeLogService: TimeLogService) {}

  list = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const { taskId, date, tzOffset } = req.query as {
        taskId?: string;
        date?: string;
        tzOffset?: number;
      };
      const timeLogs = await this.timeLogService.listTimeLogs(req.user.id, {
        taskId,
        date,
        tzOffset,
      });
      res.status(200).json({ timeLogs });
    } catch (error) {
      next(error);
    }
  };

  create = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const timeLog = await this.timeLogService.createManualTimeLog(req.user.id, req.body);
      res.status(201).json({ timeLog });
    } catch (error) {
      next(error);
    }
  };

  update = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const { id } = req.params as { id: string };
      const timeLog = await this.timeLogService.updateTimeLog(req.user.id, id, req.body);
      res.status(200).json({ timeLog });
    } catch (error) {
      next(error);
    }
  };

  remove = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const { id } = req.params as { id: string };
      await this.timeLogService.deleteTimeLog(req.user.id, id);
      res.status(200).json({ message: 'Time log deleted successfully' });
    } catch (error) {
      next(error);
    }
  };
}
