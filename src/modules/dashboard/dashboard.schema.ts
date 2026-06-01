import { z } from 'zod';
import { getCurrentMonth, getCurrentYear } from '../../utils/date';

export const dashboardQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12).default(getCurrentMonth()),
  year: z.coerce.number().int().min(2020).max(2100).default(getCurrentYear()),
});

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
