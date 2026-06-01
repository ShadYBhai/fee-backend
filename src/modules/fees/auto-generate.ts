import { prisma } from '../../lib/prisma';
import { logger } from '../../lib/logger';

/**
 * Auto-generates PENDING fee records for all active students.
 * Skips students who already have a record covering the given month/year.
 * Safe to run multiple times — idempotent.
 */
export async function autoGenerateMonthlyFees(month: number, year: number): Promise<{ created: number; skipped: number }> {
  // Get all active students for all owners
  const students = await prisma.student.findMany({
    where: { status: 'ACTIVE' },
    select: {
      id: true,
      owner_id: true,
      default_fee: true,
    },
  });

  let created = 0;
  let skipped = 0;

  for (const student of students) {
    // Check if a fee record already covers this month/year
    const existing = await prisma.feeRecord.findFirst({
      where: {
        student_id: student.id,
        owner_id: student.owner_id,
        // covers this month: month_from <= month <= month_to within same year
        year_from: { lte: year },
        year_to: { gte: year },
        month_from: { lte: month },
        month_to: { gte: month },
      },
    });

    if (existing) {
      skipped++;
      continue;
    }

    await prisma.feeRecord.create({
      data: {
        student_id: student.id,
        owner_id: student.owner_id,
        month_from: month,
        year_from: year,
        month_to: month,
        year_to: year,
        months_covered: 1,
        amount_due: student.default_fee,
        discount: 0,
        amount_paid: 0,
        status: 'PENDING',
        payment_mode: null,
        payment_date: null,
        notes: null,
      },
    });

    created++;
  }

  logger.info({ month, year, created, skipped }, 'Auto-generated monthly fee records');
  return { created, skipped };
}
