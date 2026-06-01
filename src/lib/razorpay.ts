import Razorpay from 'razorpay';
import { env } from '../config/env';
import { logger } from './logger';

let razorpay: Razorpay | null = null;

if (env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
  try {
    razorpay = new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    });
  } catch (error) {
    logger.error({ error }, 'Failed to initialize Razorpay client');
  }
}

export interface SubscriptionResponse {
  subscriptionId: string;
  paymentLink: string;
}

export async function createSubscription(
  plan: 'STARTER' | 'GROWTH',
  period: 'monthly' | 'yearly',
): Promise<SubscriptionResponse> {
  if (!razorpay) {
    const mockSubId = `sub_mock_${Math.random().toString(36).substring(2, 15)}`;
    const mockPaymentLink = `https://checkout.razorpay.com/mock-subscription?sub_id=${mockSubId}`;
    logger.info({ plan, period, mockSubId }, '[MOCK BILLING] Created mock subscription');
    return {
      subscriptionId: mockSubId,
      paymentLink: mockPaymentLink,
    };
  }

  try {
    const planIdEnvName = `RAZORPAY_${plan}_${period.toUpperCase()}_PLAN_ID`;
    const planId = process.env[planIdEnvName] || 'plan_default_id';

    const subscription = await razorpay.subscriptions.create({
      plan_id: planId,
      total_count: period === 'monthly' ? 12 : 1,
      quantity: 1,
      customer_notify: 1,
    });

    return {
      subscriptionId: subscription.id,
      paymentLink: subscription.short_url || `https://checkout.razorpay.com/v1/checkout.js`,
    };
  } catch (error) {
    logger.error({ error, plan, period }, 'Razorpay subscription creation failed, falling back to mock');
    const mockSubId = `sub_mock_${Math.random().toString(36).substring(2, 15)}`;
    return {
      subscriptionId: mockSubId,
      paymentLink: `https://checkout.razorpay.com/mock-subscription?sub_id=${mockSubId}`,
    };
  }
}

export function verifyWebhookSignature(body: string, signature: string, secret: string): boolean {
  if (!razorpay) {
    logger.info('[MOCK WEBHOOK] Mock validation succeeded');
    return true;
  }
  try {
    return Razorpay.validateWebhookSignature(body, signature, secret);
  } catch (error) {
    logger.error({ error }, 'Razorpay signature validation error');
    return false;
  }
}
