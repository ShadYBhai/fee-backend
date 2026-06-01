import { z } from 'zod';

const indianMobile = z
  .string()
  .regex(/^[6-9]\d{9}$/, 'Must be a valid 10-digit Indian mobile number');

export const createStudentSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  parent_mobile: indianMobile,
  batch_id: z.string().optional(),
  default_fee: z.coerce.number().min(0, 'Fee must be non-negative'),
  admission_date: z.coerce.date().optional(),
});

export const updateStudentSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  parent_mobile: indianMobile.optional(),
  batch_id: z.string().nullable().optional(),
  default_fee: z.coerce.number().min(0).optional(),
});

export const studentIdParamSchema = z.object({
  id: z.string().min(1, 'Student ID is required'),
});

export const listStudentsQuerySchema = z.object({
  batch_id: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional().default('ACTIVE'),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type ListStudentsQuery = z.infer<typeof listStudentsQuerySchema>;
