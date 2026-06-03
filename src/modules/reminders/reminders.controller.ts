import { createHandler } from '../../utils/handler';
import { ResponseHelpers } from '../../utils/api-response';
import {
  generateReminderSchema,
  generateBulkReminderSchema,
  listRemindersQuerySchema,
  monthlySummaryQuerySchema,
} from './reminders.schema';
import * as ReminderService from './reminders.service';

/**
 * POST /api/v1/reminders/single
 * Generate a WhatsApp reminder link for one fee record.
 * Logs the reminder.
 */
export const generateReminder = createHandler(
  { body: generateReminderSchema },
  async (req, res) => {
    const result = await ReminderService.generateReminder(req.owner!.id, req.body);
    ResponseHelpers.created(res, 'Reminder generated. Open the WhatsApp link to send it.', result);
  },
);

/**
 * POST /api/v1/reminders/bulk
 * Generate WhatsApp links for all pending/partial students in a given month.
 */
export const generateBulkReminders = createHandler(
  { body: generateBulkReminderSchema },
  async (req, res) => {
    const result = await ReminderService.generateBulkReminders(req.owner!.id, req.body);
    ResponseHelpers.created(
      res,
      result.count > 0
        ? `${result.count} reminder(s) generated.`
        : 'No pending students found for this month.',
      result,
    );
  },
);

/**
 * GET /api/v1/reminders
 * List all reminder logs for the owner.
 */
export const listReminders = createHandler(
  { query: listRemindersQuerySchema },
  async (req, res) => {
    const { reminders, total, page, limit, pages } = await ReminderService.listReminders(
      req.owner!.id,
      req.query,
    );
    ResponseHelpers.paginated(res, 'Reminders fetched.', reminders, { page, limit, total, pages });
  },
);

/**
 * GET /api/v1/reminders/monthly-summary?token=xxx
 * Magic-link route: returns pending students for the month encoded in the token.
 */
export const getMonthlySummary = createHandler(
  {},
  async (req, res) => {
    const month = req.magic!.month;
    const year = req.magic!.year;
    const summary = await ReminderService.getMonthlySummary(req.owner!.id, month, year);
    ResponseHelpers.ok(res, 'Monthly summary fetched.', summary);
  },
);

/**
 * POST /api/v1/reminders/send-to-owner
 * Authenticated: manually trigger the owner WhatsApp summary.
 */
export const sendSummaryToOwner = createHandler(
  { body: monthlySummaryQuerySchema },
  async (req, res) => {
    const { month, year } = req.body;
    const result = await ReminderService.sendSummaryToOwner(req.owner!.id, month, year);
    ResponseHelpers.ok(
      res,
      result.sent
        ? `Summary sent to owner's WhatsApp (${result.pending_count} students).`
        : 'Wati not configured — magic link generated only.',
      result,
    );
  },
);

/**
 * GET /api/v1/reminders/export-csv?token=xxx
 * Magic-link route: downloads CSV of pending students for the month.
 */
export const exportCsv = createHandler(
  {},
  async (req, res) => {
    const month = req.magic?.month ?? Number(req.query.month);
    const year = req.magic?.year ?? Number(req.query.year);
    if (!month || !year) {
      res.status(400).json({ error: 'month and year are required' });
      return;
    }
    const csv = await ReminderService.exportMonthlyCSV(req.owner!.id, month, year);
    const monthStr = String(month).padStart(2, '0');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="pending-fees-${year}-${monthStr}.csv"`);
    res.send(csv);
  },
);
