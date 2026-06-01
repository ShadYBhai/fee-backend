import { createHandler } from '../../utils/handler';
import { ResponseHelpers } from '../../utils/api-response';
import {
  createBatchSchema,
  updateBatchSchema,
  batchIdParamSchema,
} from './batches.schema';
import * as BatchService from './batches.service';

export const listBatches = createHandler(async (req, res) => {
  const batches = await BatchService.listBatches(req.owner!.id);
  ResponseHelpers.ok(res, 'Batches fetched.', batches);
});

export const getBatch = createHandler(
  { params: batchIdParamSchema },
  async (req, res) => {
    const batch = await BatchService.getBatch(req.owner!.id, req.params.id);
    ResponseHelpers.ok(res, 'Batch fetched.', batch);
  },
);

export const createBatch = createHandler(
  { body: createBatchSchema },
  async (req, res) => {
    const batch = await BatchService.createBatch(req.owner!.id, req.body);
    ResponseHelpers.created(res, 'Batch created.', batch);
  },
);

export const updateBatch = createHandler(
  { params: batchIdParamSchema, body: updateBatchSchema },
  async (req, res) => {
    const batch = await BatchService.updateBatch(req.owner!.id, req.params.id, req.body);
    ResponseHelpers.updated(res, 'Batch updated.', batch);
  },
);

export const deactivateBatch = createHandler(
  { params: batchIdParamSchema },
  async (req, res) => {
    await BatchService.deactivateBatch(req.owner!.id, req.params.id);
    ResponseHelpers.deleted(res, 'Batch deactivated.');
  },
);
