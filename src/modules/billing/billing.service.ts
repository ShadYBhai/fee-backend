import { prisma } from '../../lib/prisma';
import { createSubscription } from '../../lib/razorpay';
import { AppError } from '../../utils/app-error';
import { PLANS, type SubscribePlanInput } from './billing.schema';

// ── Get current billing status ─────────────────────────────────────────────────

export async function getBillingStatus(ownerId: string) {
  const owner = await prisma.owner.findUnique({
    where: { id: ownerId },
    select: { plan: true, plan_expiry: true, razorpay_sub_id: true },
  });
  if (!owner) throw new AppError('NOT_FOUND', 'Owner not found.');

  const isTrialExpired =
    owner.plan === 'TRIAL' && owner.plan_expiry != null && owner.plan_expiry < new Date();

  const isPlanActive =
    !isTrialExpired &&
    (owner.plan_expiry == null || owner.plan_expiry > new Date());

  return {
    plan: owner.plan,
    plan_expiry: owner.plan_expiry,
    razorpay_sub_id: owner.razorpay_sub_id,
    is_active: isPlanActive,
    is_trial_expired: isTrialExpired,
  };
}

// ── Get available plans ────────────────────────────────────────────────────────

export function getAvailablePlans() {
  return Object.entries(PLANS).map(([key, value]) => ({ id: key, ...value }));
}

// ── Subscribe to a plan ────────────────────────────────────────────────────────

export async function subscribeToPlan(ownerId: string, input: SubscribePlanInput) {
  const owner = await prisma.owner.findUnique({ where: { id: ownerId } });
  if (!owner) throw new AppError('NOT_FOUND', 'Owner not found.');

  // Don't allow subscribing to the same active plan
  if (
    owner.plan === input.plan &&
    owner.plan_expiry != null &&
    owner.plan_expiry > new Date()
  ) {
    throw new AppError('CONFLICT', `You are already on the ${input.plan} plan.`);
  }

  const { subscriptionId, paymentLink } = await createSubscription(input.plan, input.period);

  // Store the pending subscription ID — plan is activated via webhook
  await prisma.owner.update({
    where: { id: ownerId },
    data: { razorpay_sub_id: subscriptionId },
  });

  return {
    subscription_id: subscriptionId,
    payment_link: paymentLink,
    plan: input.plan,
    period: input.period,
    message: 'Complete payment via the link. Your plan will activate automatically after payment.',
  };
}
