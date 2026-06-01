import cron from 'node-cron';
import { logger } from './logger';
import { autoGenerateMonthlyFees } from '../modules/fees/auto-generate';

/**
 * Runs on the 1st of every month at 6:00 AM.
 * Auto-generates PENDING fee records for all active students.
 */
export function startCronJobs() {
  cron.schedule('0 6 1 * *', async () => {
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = now.getFullYear();

    logger.info({ month, year }, 'Cron: starting monthly fee auto-generation');

    try {
      const result = await autoGenerateMonthlyFees(month, year);
      logger.info(result, 'Cron: monthly fee auto-generation complete');
    } catch (err) {
      logger.error({ err }, 'Cron: monthly fee auto-generation failed');
    }
  });

  logger.info('Cron jobs started');
}
