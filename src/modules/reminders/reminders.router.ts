import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import { magicAuth } from '../../middleware/magic-auth';
import * as ReminderController from './reminders.controller';

export const remindersRouter = Router();

// ── Authenticated routes ──────────────────────────────────────────────────────
remindersRouter.get('/', authenticate, ReminderController.listReminders);
remindersRouter.post('/single', authenticate, ReminderController.generateReminder);
remindersRouter.post('/bulk', authenticate, ReminderController.generateBulkReminders);
remindersRouter.post('/send-to-owner', authenticate, ReminderController.sendSummaryToOwner);

// ── Magic-link routes (no login required, token in query string) ──────────────
// GET /reminders/monthly-summary?token=xxx  — or with ?month=&year= when authenticated
remindersRouter.get('/monthly-summary', magicAuth, ReminderController.getMonthlySummary);
remindersRouter.get('/export-csv', magicAuth, ReminderController.exportCsv);
