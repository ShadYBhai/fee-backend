import { z } from 'zod';

export const createBatchSchema = z.object({
  name: z.string().min(1, 'Batch name is required').max(100),
  timing: z.string().max(50).optional(),
  subject: z.string().max(100).optional(),
});

export const updateBatchSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  timing: z.string().max(50).optional(),
  subject: z.string().max(100).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

export const batchIdParamSchema = z.object({
  id: z.string().min(1, 'Batch ID is required'),
});

export type CreateBatchInput = z.infer<typeof createBatchSchema>;
export type UpdateBatchInput = z.infer<typeof updateBatchSchema>;
