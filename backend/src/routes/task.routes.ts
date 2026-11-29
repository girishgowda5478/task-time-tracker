import { Router, type RequestHandler } from 'express';
import type { TaskController } from '../controllers/task.controller.js';
import { validate } from '../middleware/validate.js';
import {
  createTaskSchema,
  enhanceTaskSchema,
  listTasksQuerySchema,
  startTimerBodySchema,
  stopTimerBodySchema,
  taskIdParamSchema,
  updateTaskSchema,
} from '../validators/task.validator.js';

export function createTaskRouter(controller: TaskController, requireAuth: RequestHandler): Router {
  const router = Router();

  router.use(requireAuth);

  router.get('/', validate({ query: listTasksQuerySchema }), controller.list);
  router.post('/enhance', validate({ body: enhanceTaskSchema }), controller.enhance);
  router.post('/', validate({ body: createTaskSchema }), controller.create);
  router.get('/:id', validate({ params: taskIdParamSchema }), controller.getById);
  router.patch(
    '/:id',
    validate({ params: taskIdParamSchema, body: updateTaskSchema }),
    controller.update
  );
  router.delete('/:id', validate({ params: taskIdParamSchema }), controller.remove);

  router.post(
    '/:id/timer/start',
    validate({ params: taskIdParamSchema, body: startTimerBodySchema }),
    controller.startTimer
  );
  router.post(
    '/:id/timer/stop',
    validate({ params: taskIdParamSchema, body: stopTimerBodySchema }),
    controller.stopTimer
  );

  return router;
}
