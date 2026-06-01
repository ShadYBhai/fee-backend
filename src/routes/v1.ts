import { Router } from 'express';

import { authRouter } from '../modules/auth/auth.router';
import { batchesRouter } from '../modules/batches/batches.router';
import { billingRouter } from '../modules/billing/billing.router';
import { dashboardRouter } from '../modules/dashboard/dashboard.router';
import { feesRouter } from '../modules/fees/fees.router';
import { remindersRouter } from '../modules/reminders/reminders.router';
import { studentsRouter } from '../modules/students/students.router';
import { webhooksRouter } from '../modules/webhooks/webhooks.router';

export const v1 = Router();

v1.get('/health', (_req, res) => res.json({ ok: true, version: 1 }));

v1.use('/auth', authRouter);
v1.use('/batches', batchesRouter);
v1.use('/billing', billingRouter);
v1.use('/dashboard', dashboardRouter);
v1.use('/fees', feesRouter);
v1.use('/reminders', remindersRouter);
v1.use('/students', studentsRouter);
v1.use('/webhooks', webhooksRouter);
