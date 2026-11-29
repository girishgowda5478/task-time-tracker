import { Router, type RequestHandler } from 'express';
import type { SummaryController } from '../controllers/summary.controller.js';
import { validate } from '../middleware/validate.js';
import { dailySummaryQuerySchema } from '../validators/timeLog.validator.js';

export function createSummaryRouter(
  controller: SummaryController,
  requireAuth: RequestHandler
): Router {
  const router = Router();

  router.use(requireAuth);
  router.get('/daily', validate({ query: dailySummaryQuerySchema }), controller.daily);

  return router;
}
