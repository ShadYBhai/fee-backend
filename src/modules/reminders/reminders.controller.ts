import { createHandler } from '../../utils/handler';
import { ResponseHelpers } from '../../utils/api-response';
import {
  generateReminderSchema,
  generateBulkReminderSchema,
  listRemindersQuerySchema,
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
