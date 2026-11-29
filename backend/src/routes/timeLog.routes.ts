import { Router, type RequestHandler } from 'express';
import type { TimeLogController } from '../controllers/timeLog.controller.js';
import { validate } from '../middleware/validate.js';
import {
  createTimeLogSchema,
  listTimeLogsQuerySchema,
  timeLogIdParamSchema,
  updateTimeLogSchema,
} from '../validators/timeLog.validator.js';

export function createTimeLogRouter(
  controller: TimeLogController,
  requireAuth: RequestHandler
): Router {
  const router = Router();

  router.use(requireAuth);

  router.get('/', validate({ query: listTimeLogsQuerySchema }), controller.list);
  router.post('/', validate({ body: createTimeLogSchema }), controller.create);
  router.patch(
    '/:id',
    validate({ params: timeLogIdParamSchema, body: updateTimeLogSchema }),
    controller.update
  );
  router.delete('/:id', validate({ params: timeLogIdParamSchema }), controller.remove);

  return router;
}
