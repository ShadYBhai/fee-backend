import { createHandler } from '../../utils/handler';
import { ResponseHelpers } from '../../utils/api-response';
import {
  recordFeeSchema,
  bulkRecordFeeSchema,
  updateFeeSchema,
  feeIdParamSchema,
  listFeesQuerySchema,
} from './fees.schema';
import * as FeeService from './fees.service';

export const listFees = createHandler(
  { query: listFeesQuerySchema },
  async (req, res) => {
    const { fees, total, page, limit, pages } = await FeeService.listFees(req.owner!.id, req.query);
    ResponseHelpers.paginated(res, 'Fee records fetched.', fees, { page, limit, total, pages });
  },
);

export const getFeeRecord = createHandler(
  { params: feeIdParamSchema },
  async (req, res) => {
    const fee = await FeeService.getFeeRecord(req.owner!.id, req.params.id);
    ResponseHelpers.ok(res, 'Fee record fetched.', fee);
  },
);

export const recordFee = createHandler(
  { body: recordFeeSchema },
  async (req, res) => {
    const fee = await FeeService.recordFee(req.owner!.id, req.body);
    ResponseHelpers.created(res, 'Payment recorded.', fee);
  },
);

export const updateFeeRecord = createHandler(
  { params: feeIdParamSchema, body: updateFeeSchema },
  async (req, res) => {
    const fee = await FeeService.updateFeeRecord(req.owner!.id, req.params.id, req.body);
    ResponseHelpers.updated(res, 'Fee record updated.', fee);
  },
);

export const recordBulkFees = createHandler(
  { body: bulkRecordFeeSchema },
  async (req, res) => {
    const result = await FeeService.recordBulkFees(req.owner!.id, req.body);
    ResponseHelpers.created(res, `${result.count} payment(s) recorded.`, result);
  },
);

export const downloadReceipt = createHandler(
  { params: feeIdParamSchema },
  async (req, res) => {
    const filePath = await FeeService.getReceiptPath(req.owner!.id, req.params.id);
    res.download(filePath, (err) => {
      if (err) {
        res.status(500).json({ success: false, code: 'INTERNAL_ERROR', message: 'Could not send receipt file.' });
      }
    });
  },
);
