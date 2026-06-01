import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import * as BatchController from './batches.controller';

export const batchesRouter = Router();

batchesRouter.use(authenticate);

batchesRouter.get('/', BatchController.listBatches);
batchesRouter.get('/:id', BatchController.getBatch);
batchesRouter.post('/', BatchController.createBatch);
batchesRouter.patch('/:id', BatchController.updateBatch);
batchesRouter.patch('/:id/deactivate', BatchController.deactivateBatch);
