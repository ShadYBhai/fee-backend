import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate';
import * as ReminderController from './reminders.controller';

export const remindersRouter = Router();

remindersRouter.use(authenticate);

remindersRouter.get('/', ReminderController.listReminders);
remindersRouter.post('/single', ReminderController.generateReminder);
remindersRouter.post('/bulk', ReminderController.generateBulkReminders);
