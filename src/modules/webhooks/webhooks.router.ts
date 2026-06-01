import { Router } from 'express';
import { handleRazorpayWebhook } from './webhooks.controller';

export const webhooksRouter = Router();

// No authentication — Razorpay calls this directly.
// Signature verification is done inside the controller.
webhooksRouter.post('/razorpay', handleRazorpayWebhook);
