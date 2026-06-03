import cron from 'node-cron';
import { logger } from './logger';

/**
 * MVP: No scheduled jobs active.
 * Fee generation is manual (teacher records each payment).
 * Wati WhatsApp owner notification can be enabled here when Wati is configured.
 */
export function startCronJobs() {
  // Placeholder — keeps the function signature intact for future cron additions
  cron.schedule('0 0 1 * *', () => {
    logger.debug('Cron tick — no jobs configured for MVP');
  });

  logger.info('Cron jobs started');
}
