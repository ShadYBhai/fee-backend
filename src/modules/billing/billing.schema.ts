import { z } from 'zod';

export const subscribePlanSchema = z.object({
  plan: z.enum(['STARTER', 'GROWTH']),
  period: z.enum(['monthly', 'yearly']),
});

export type SubscribePlanInput = z.infer<typeof subscribePlanSchema>;

// Static plan definitions — source of truth for pricing
export const PLANS = {
  TRIAL: {
    name: 'Trial',
    price_monthly: 0,
    price_yearly: 0,
    student_limit: 10,
    duration_days: 30,
    description: 'Free for 30 days. Up to 10 students.',
  },
  STARTER: {
    name: 'Starter',
    price_monthly: 499,
    price_yearly: 4999,
    student_limit: 100,
    description: '₹499/month or ₹4,999/year. Up to 100 students.',
  },
  GROWTH: {
    name: 'Growth',
    price_monthly: 899,
    price_yearly: 8999,
    student_limit: 300,
    description: '₹899/month or ₹8,999/year. Up to 300 students.',
  },
} as const;
