import { z } from 'zod';

export const taskStatusEnum = z.enum(['Pending', 'In Progress', 'Completed']);

export const taskIdParamSchema = z.object({
  id: z.string().uuid('Invalid task ID'),
});

export const listTasksQuerySchema = z.object({
  status: taskStatusEnum.optional(),
  search: z.string().trim().max(200).optional(),
});

export const enhanceTaskSchema = z.object({
  input: z
    .string()
    .trim()
    .min(2, 'Task input must be at least 2 characters')
    .max(500, 'Task input must be at most 500 characters'),
});

export const createTaskSchema = z.object({
  rawInput: z.string().trim().min(1, 'Task input is required').max(500),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  status: taskStatusEnum.optional().default('Pending'),
  useAi: z.boolean().optional().default(false),
  aiEnhanced: z.boolean().optional(),
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1, 'Title cannot be empty').max(160).optional(),
    description: z.string().trim().max(2000).optional(),
    status: taskStatusEnum.optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined || data.description !== undefined || data.status !== undefined,
    { message: 'At least one field (title, description, status) must be provided' }
  );

export const startTimerBodySchema = z
  .object({
    note: z.string().trim().max(500).optional().default(''),
  })
  .optional()
  .default({ note: '' });

export const stopTimerBodySchema = z
  .object({
    note: z.string().trim().max(500).optional(),
  })
  .optional()
  .default({});
