import { z } from 'zod';

export const timeLogIdParamSchema = z.object({
  id: z.string().uuid('Invalid time log ID'),
});

export const listTimeLogsQuerySchema = z.object({
  taskId: z.string().uuid('Invalid task ID').optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .optional(),
  tzOffset: z.coerce.number().int().min(-840).max(840).optional().default(0),
});

export const createTimeLogSchema = z
  .object({
    taskId: z.string().uuid('Invalid task ID'),
    startedAt: z.string().datetime({ message: 'startedAt must be an ISO 8601 timestamp' }),
    endedAt: z.string().datetime({ message: 'endedAt must be an ISO 8601 timestamp' }),
    note: z.string().trim().max(500).optional().default(''),
  })
  .refine((data) => new Date(data.endedAt).getTime() > new Date(data.startedAt).getTime(), {
    message: 'endedAt must be after startedAt',
  });

export const updateTimeLogSchema = z
  .object({
    note: z.string().trim().max(500).optional(),
    startedAt: z.string().datetime({ message: 'startedAt must be an ISO 8601 timestamp' }).optional(),
    endedAt: z.string().datetime({ message: 'endedAt must be an ISO 8601 timestamp' }).optional(),
  })
  .refine(
    (data) =>
      data.note !== undefined || data.startedAt !== undefined || data.endedAt !== undefined,
    { message: 'At least one field (note, startedAt, endedAt) must be provided' }
  );

export const dailySummaryQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
    .optional(),
  tzOffset: z.coerce.number().int().min(-840).max(840).optional().default(0),
});
