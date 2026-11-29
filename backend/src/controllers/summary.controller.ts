import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { SummaryService } from '../services/summary.service.js';
import { unauthorized } from '../utils/errors.js';

export class SummaryController {
  constructor(private readonly summaryService: SummaryService) {}

  daily = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw unauthorized();
      const { date, tzOffset } = req.query as { date?: string; tzOffset?: number };
      const summary = await this.summaryService.getDailySummary(req.user.id, {
        date,
        tzOffset,
      });
      res.status(200).json({ summary });
    } catch (error) {
      next(error);
    }
  };
}
