import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import * as FeeController from './fees.controller';

export const feesRouter = Router();

feesRouter.use(authenticate);

feesRouter.get('/', FeeController.listFees);
feesRouter.get('/:id', FeeController.getFeeRecord);
feesRouter.get('/:id/receipt', FeeController.downloadReceipt);
feesRouter.post('/', FeeController.recordFee);
feesRouter.post('/bulk', FeeController.recordBulkFees);
feesRouter.patch('/:id', FeeController.updateFeeRecord);
