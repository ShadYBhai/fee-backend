import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';
import { sendSummaryToOwner } from './reminders.service';

/**
 * Called by the monthly cron job.
 * Iterates over all owners and sends each one their pending-fees summary via WhatsApp.
 * Failures for individual owners are logged but do not abort others.
 */
export async function sendSummaryToOwnerForAll(month: number, year: number) {
  const allOwners = await prisma.owner.findMany({
    select: { id: true, name: true, mobile: true },
  });
  // Only owners with a phone number can receive WhatsApp messages
  const owners = allOwners.filter((o): o is typeof o & { mobile: string } => o.mobile != null);

  let sent = 0;
  let failed = 0;

  for (const owner of owners) {
    try {
      const result = await sendSummaryToOwner(owner.id, month, year);
      if (result.sent) {
        sent++;
        logger.info({ ownerId: owner.id, pendingCount: result.pending_count }, 'Owner summary sent');
      } else {
        // Wati not configured — no-op
        logger.debug({ ownerId: owner.id }, 'Wati not configured, skipped');
      }
    } catch (err) {
      failed++;
      logger.error({ err, ownerId: owner.id }, 'Failed to send owner summary');
    }
  }

  return { total: owners.length, sent, failed };
}
