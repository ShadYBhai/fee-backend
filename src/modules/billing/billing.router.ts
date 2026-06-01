import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import * as BillingController from './billing.controller';

export const billingRouter = Router();

billingRouter.use(authenticate);

billingRouter.get('/plans', BillingController.getPlans);
billingRouter.get('/status', BillingController.getBillingStatus);
billingRouter.post('/subscribe', BillingController.subscribeToPlan);
