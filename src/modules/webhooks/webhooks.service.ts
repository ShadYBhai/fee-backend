import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';

// How many days to extend plan from today when a payment succeeds
const PLAN_DURATION_DAYS: Record<string, number> = {
  monthly: 31,
  yearly: 366,
};

// Map Razorpay plan IDs to our Plan enum
// In production set RAZORPAY_STARTER_MONTHLY_PLAN_ID etc in env
function resolvePlanFromRazorpayPlanId(razorpayPlanId: string): 'STARTER' | 'GROWTH' | null {
  const starterMonthly = process.env.RAZORPAY_STARTER_MONTHLY_PLAN_ID;
  const starterYearly = process.env.RAZORPAY_STARTER_YEARLY_PLAN_ID;
  const growthMonthly = process.env.RAZORPAY_GROWTH_MONTHLY_PLAN_ID;
  const growthYearly = process.env.RAZORPAY_GROWTH_YEARLY_PLAN_ID;

  if (razorpayPlanId === starterMonthly || razorpayPlanId === starterYearly) return 'STARTER';
  if (razorpayPlanId === growthMonthly || razorpayPlanId === growthYearly) return 'GROWTH';

  // Fallback: try to infer from plan ID string
  if (razorpayPlanId.toLowerCase().includes('starter')) return 'STARTER';
  if (razorpayPlanId.toLowerCase().includes('growth')) return 'GROWTH';

  return null;
}

function resolvePeriodFromRazorpayPlanId(razorpayPlanId: string): 'monthly' | 'yearly' {
  if (razorpayPlanId.toLowerCase().includes('yearly') || razorpayPlanId.toLowerCase().includes('annual')) {
    return 'yearly';
  }
  return 'monthly';
}

function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

// ── subscription.activated ────────────────────────────────────────────────────
// Fires when a new subscription is created and first payment is made.

export async function handleSubscriptionActivated(payload: Record<string, unknown>) {
  const subscription = (payload.subscription as Record<string, unknown>)?.entity as Record<string, unknown>;
  if (!subscription) return;

  const subId = subscription.id as string;
  const razorpayPlanId = subscription.plan_id as string;

  const plan = resolvePlanFromRazorpayPlanId(razorpayPlanId ?? '');
  const period = resolvePeriodFromRazorpayPlanId(razorpayPlanId ?? '');
  const days = PLAN_DURATION_DAYS[period] ?? 31;

  if (!plan) {
    logger.warn({ subId, razorpayPlanId }, 'Could not resolve plan from Razorpay plan ID');
    return;
  }

  await prisma.owner.updateMany({
    where: { razorpay_sub_id: subId },
    data: {
      plan,
      plan_expiry: addDays(new Date(), days),
    },
  });

  logger.info({ subId, plan, period }, 'Subscription activated — plan updated');
}

// ── subscription.charged ──────────────────────────────────────────────────────
// Fires on every successful recurring charge. Extend the expiry.

export async function handleSubscriptionCharged(payload: Record<string, unknown>) {
  const subscription = (payload.subscription as Record<string, unknown>)?.entity as Record<string, unknown>;
  if (!subscription) return;

  const subId = subscription.id as string;
  const razorpayPlanId = subscription.plan_id as string;

  const period = resolvePeriodFromRazorpayPlanId(razorpayPlanId ?? '');
  const days = PLAN_DURATION_DAYS[period] ?? 31;
  const plan = resolvePlanFromRazorpayPlanId(razorpayPlanId ?? '');

  const owner = await prisma.owner.findFirst({ where: { razorpay_sub_id: subId } });
  if (!owner) {
    logger.warn({ subId }, 'No owner found for Razorpay subscription (charge event)');
    return;
  }

  // Extend from current expiry (if in future) or from now
  const base = owner.plan_expiry && owner.plan_expiry > new Date() ? owner.plan_expiry : new Date();

  await prisma.owner.update({
    where: { id: owner.id },
    data: {
      plan: plan ?? owner.plan,
      plan_expiry: addDays(base, days),
    },
  });

  logger.info({ subId, ownerId: owner.id }, 'Subscription charged — plan expiry extended');
}

// ── subscription.cancelled ────────────────────────────────────────────────────
// Fires when owner cancels. Downgrade to TRIAL after current period ends.
// We just set plan back to TRIAL and clear the sub ID.

export async function handleSubscriptionCancelled(payload: Record<string, unknown>) {
  const subscription = (payload.subscription as Record<string, unknown>)?.entity as Record<string, unknown>;
  if (!subscription) return;

  const subId = subscription.id as string;

  await prisma.owner.updateMany({
    where: { razorpay_sub_id: subId },
    data: {
      plan: 'TRIAL',
      plan_expiry: new Date(), // expired immediately
      razorpay_sub_id: null,
    },
  });

  logger.info({ subId }, 'Subscription cancelled — owner downgraded to TRIAL');
}

// ── subscription.halted ───────────────────────────────────────────────────────
// Fires when payment fails repeatedly. Same as cancelled for now.

export async function handleSubscriptionHalted(payload: Record<string, unknown>) {
  const subscription = (payload.subscription as Record<string, unknown>)?.entity as Record<string, unknown>;
  if (!subscription) return;

  const subId = subscription.id as string;

  await prisma.owner.updateMany({
    where: { razorpay_sub_id: subId },
    data: {
      plan: 'TRIAL',
      plan_expiry: new Date(),
      razorpay_sub_id: null,
    },
  });

  logger.warn({ subId }, 'Subscription halted — owner downgraded to TRIAL');
}
