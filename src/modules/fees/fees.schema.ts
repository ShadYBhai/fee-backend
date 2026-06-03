import { z } from 'zod';

export const recordFeeSchema = z.object({
  student_id: z.string().min(1, 'Student ID is required'),
  month_from: z.number().int().min(1).max(12),
  year_from: z.number().int().min(2020).max(2100),
  month_to: z.number().int().min(1).max(12),
  year_to: z.number().int().min(2020).max(2100),
  amount_due: z.coerce.number().min(0, 'Amount due must be non-negative'),
  discount: z.coerce.number().min(0).default(0),
  amount_paid: z.coerce.number().min(0, 'Amount paid must be non-negative'),
  payment_mode: z.enum(['CASH', 'UPI', 'BANK_TRANSFER']).optional(),
  payment_date: z.coerce.date().optional(),
  notes: z.string().max(500).optional(),
}).refine(
  (data) =>
    data.year_from < data.year_to ||
    (data.year_from === data.year_to && data.month_from <= data.month_to),
  { message: 'Start month/year must be before or equal to end month/year', path: ['month_from'] },
);

export const updateFeeSchema = z.object({
  amount_paid: z.coerce.number().min(0).optional(),
  discount: z.coerce.number().min(0).optional(),
  payment_mode: z.enum(['CASH', 'UPI', 'BANK_TRANSFER']).optional(),
  payment_date: z.coerce.date().optional(),
  notes: z.string().max(500).optional(),
});

export const feeIdParamSchema = z.object({
  id: z.string().min(1, 'Fee record ID is required'),
});

export const listFeesQuerySchema = z.object({
  student_id: z.string().optional(),
  status: z.enum(['PENDING', 'PARTIAL', 'PAID']).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2020).optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export const bulkRecordFeeSchema = z.object({
  student_ids: z.array(z.string().min(1)).min(1, 'Select at least one student'),
  month_from: z.number().int().min(1).max(12),
  year_from: z.number().int().min(2020).max(2100),
  month_to: z.number().int().min(1).max(12),
  year_to: z.number().int().min(2020).max(2100),
  // Each student pays their full (default_fee × months − discount) — always PAID
  discount: z.coerce.number().min(0).default(0),
  payment_mode: z.enum(['CASH', 'UPI', 'BANK_TRANSFER']).optional(),
  payment_date: z.coerce.date().optional(),
  notes: z.string().max(500).optional(),
}).refine(
  (data) =>
    data.year_from < data.year_to ||
    (data.year_from === data.year_to && data.month_from <= data.month_to),
  { message: 'Start month/year must be before or equal to end month/year', path: ['month_from'] },
);

export type RecordFeeInput = z.infer<typeof recordFeeSchema>;
export type BulkRecordFeeInput = z.infer<typeof bulkRecordFeeSchema>;
export type UpdateFeeInput = z.infer<typeof updateFeeSchema>;
export type ListFeesQuery = z.infer<typeof listFeesQuerySchema>;
