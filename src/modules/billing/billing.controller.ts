import { createHandler } from '../../utils/handler';
import { ResponseHelpers } from '../../utils/api-response';
import { subscribePlanSchema } from './billing.schema';
import * as BillingService from './billing.service';

/**
 * GET /api/v1/billing/plans
 * Public-ish (still auth required) — returns all available plans with pricing.
 */
export const getPlans = createHandler(async (_req, res) => {
  const plans = BillingService.getAvailablePlans();
  ResponseHelpers.ok(res, 'Plans fetched.', plans);
});

/**
 * GET /api/v1/billing/status
 * Returns the owner's current plan, expiry, and active status.
 */
export const getBillingStatus = createHandler(async (req, res) => {
  const status = await BillingService.getBillingStatus(req.owner!.id);
  ResponseHelpers.ok(res, 'Billing status fetched.', status);
});

/**
 * POST /api/v1/billing/subscribe
 * Initiates a Razorpay subscription. Returns a payment link.
 * The plan is activated after the webhook confirms payment.
 */
export const subscribeToPlan = createHandler(
  { body: subscribePlanSchema },
  async (req, res) => {
    const result = await BillingService.subscribeToPlan(req.owner!.id, req.body);
    ResponseHelpers.created(res, result.message, result);
  },
);
