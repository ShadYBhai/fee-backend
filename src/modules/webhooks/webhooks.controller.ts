import type { Request, Response } from 'express';
import { verifyWebhookSignature } from '../../lib/razorpay';
import { logger } from '../../lib/logger';
import { env } from '../../config/env';
import * as WebhookService from './webhooks.service';

/**
 * POST /api/v1/webhooks/razorpay
 *
 * Receives Razorpay subscription lifecycle events.
 * Signature is verified before processing.
 * Raw body is required — express.json() must NOT run before this route.
 */
export async function handleRazorpayWebhook(req: Request, res: Response): Promise<void> {
  const signature = req.headers['x-razorpay-signature'] as string | undefined;

  if (!signature) {
    logger.warn('Razorpay webhook received without signature');
    res.status(400).json({ success: false, message: 'Missing signature header.' });
    return;
  }

  const rawBody = (req as Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body);

  const isValid = verifyWebhookSignature(rawBody, signature, env.RAZORPAY_WEBHOOK_SECRET);
  if (!isValid) {
    logger.warn({ signature }, 'Razorpay webhook signature verification failed');
    res.status(400).json({ success: false, message: 'Invalid webhook signature.' });
    return;
  }

  const event = req.body?.event as string | undefined;
  const payload = req.body?.payload as Record<string, unknown> | undefined;

  logger.info({ event }, 'Razorpay webhook received');

  try {
    switch (event) {
      case 'subscription.activated':
        await WebhookService.handleSubscriptionActivated(payload ?? {});
        break;
      case 'subscription.charged':
        await WebhookService.handleSubscriptionCharged(payload ?? {});
        break;
      case 'subscription.cancelled':
        await WebhookService.handleSubscriptionCancelled(payload ?? {});
        break;
      case 'subscription.halted':
        await WebhookService.handleSubscriptionHalted(payload ?? {});
        break;
      default:
        // Acknowledge but ignore events we don't handle
        logger.info({ event }, 'Unhandled Razorpay webhook event — acknowledged');
    }
  } catch (err) {
    logger.error({ err, event }, 'Error processing Razorpay webhook');
    // Still return 200 so Razorpay doesn't retry
  }

  res.status(200).json({ success: true, received: true });
}
