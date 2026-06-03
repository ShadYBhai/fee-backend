import { z } from 'zod';

export const generateReminderSchema = z.object({
  student_id: z.string().min(1, 'Student ID is required'),
  fee_record_id: z.string().min(1, 'Fee record ID is required'),
});

export const generateBulkReminderSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(2020).max(2100),
});

export const listRemindersQuerySchema = z.object({
  student_id: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
});

export const monthlySummaryQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2020).max(2100),
});

export type GenerateReminderInput = z.infer<typeof generateReminderSchema>;
export type GenerateBulkReminderInput = z.infer<typeof generateBulkReminderSchema>;
export type ListRemindersQuery = z.infer<typeof listRemindersQuerySchema>;
export type MonthlySummaryQuery = z.infer<typeof monthlySummaryQuerySchema>;
