import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import type { DashboardQuery } from './dashboard.schema';
import { autoGenerateMonthlyFees } from '../fees/auto-generate';

export async function getDashboard(ownerId: string, query: DashboardQuery) {
  const { month, year } = query;

  // Fee records that cover the requested month/year.
  // A record covers month M/Y if: year_from <= Y <= year_to
  // AND if year_from == year_to then month_from <= M <= month_to.
  // Simplified condition that works for the common single-month case and
  // multi-month ranges:
  const monthFilter: Prisma.FeeRecordWhereInput = {
    owner_id: ownerId,
    OR: [
      // Single-year range: both endpoints in same year
      {
        year_from: year,
        year_to: year,
        month_from: { lte: month },
        month_to: { gte: month },
      },
      // Spans multiple years — year_from < year < year_to (fully inside)
      { year_from: { lt: year }, year_to: { gt: year } },
      // Starts before, ends in this year at or after this month
      { year_from: { lt: year }, year_to: year, month_to: { gte: month } },
      // Starts in this year at or before this month, ends after
      { year_from: year, month_from: { lte: month }, year_to: { gt: year } },
    ],
  };

  // Run all queries in parallel
  const [
    totalStudents,
    feeAggregates,
    paidCount,
    partialCount,
    pendingCount,
    last5Payments,
    pendingStudents,
    owner,
  ] = await Promise.all([
    // Total active students
    prisma.student.count({ where: { owner_id: ownerId, status: 'ACTIVE' } }),

    // Sum of amount_paid and net due for the month
    prisma.feeRecord.aggregate({
      where: monthFilter,
      _sum: { amount_paid: true, amount_due: true, discount: true },
    }),

    // Count by status
    prisma.feeRecord.count({ where: { ...monthFilter, status: 'PAID' } }),
    prisma.feeRecord.count({ where: { ...monthFilter, status: 'PARTIAL' } }),
    prisma.feeRecord.count({ where: { ...monthFilter, status: 'PENDING' } }),

    // Last 5 payments received (amount_paid > 0, most recent first)
    prisma.feeRecord.findMany({
      where: { owner_id: ownerId, amount_paid: { gt: 0 } },
      include: { student: { select: { id: true, name: true } } },
      orderBy: { payment_date: 'desc' },
      take: 5,
    }),

    // Students who have not fully paid for this month
    prisma.feeRecord.findMany({
      where: { ...monthFilter, status: { in: ['PENDING', 'PARTIAL'] } },
      include: {
        student: { select: { id: true, name: true, parent_mobile: true } },
      },
      orderBy: { created_at: 'desc' },
    }),

    // Owner info for plan
    prisma.owner.findUnique({
      where: { id: ownerId },
      select: { plan: true, plan_expiry: true },
    }),
  ]);

  const totalCollected = Number(feeAggregates._sum.amount_paid ?? 0);
  const totalDue = Number(feeAggregates._sum.amount_due ?? 0);
  const totalDiscount = Number(feeAggregates._sum.discount ?? 0);
  const totalNetDue = totalDue - totalDiscount;
  const totalPending = Math.max(0, totalNetDue - totalCollected);
  const collectionPercentage =
    totalNetDue > 0 ? Math.round((totalCollected / totalNetDue) * 100) : 0;

  return {
    month,
    year,
    plan: owner?.plan ?? 'TRIAL',
    plan_expiry: owner?.plan_expiry ?? null,
    total_students: totalStudents,
    total_collected: totalCollected,
    total_pending: totalPending,
    collection_percentage: collectionPercentage,
    paid_count: paidCount,
    partial_count: partialCount,
    pending_count: pendingCount,
    last_5_payments: last5Payments.map((f) => ({
      id: f.id,
      student_id: f.student_id,
      student_name: f.student.name,
      amount_paid: Number(f.amount_paid),
      payment_mode: f.payment_mode,
      payment_date: f.payment_date,
      receipt_number: f.receipt_number,
    })),
    pending_students: pendingStudents.map((f) => ({
      fee_record_id: f.id,
      student_id: f.student_id,
      student_name: f.student.name,
      parent_mobile: f.student.parent_mobile,
      amount_due: Number(f.amount_due),
      discount: Number(f.discount),
      amount_paid: Number(f.amount_paid),
      status: f.status,
    })),
  };
}

// ── This Month — all students with current month fee status ───────────────────

export async function getThisMonth(ownerId: string) {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  // Auto-generate records for any student that doesn't have one yet
  await autoGenerateMonthlyFees(month, year);

  // Fetch all active students with their fee record for this month
  const students = await prisma.student.findMany({
    where: { owner_id: ownerId, status: 'ACTIVE' },
    include: {
      batch: { select: { id: true, name: true } },
      fees: {
        where: {
          owner_id: ownerId,
          year_from: { lte: year },
          year_to: { gte: year },
          month_from: { lte: month },
          month_to: { gte: month },
        },
        orderBy: { created_at: 'desc' as const },
        take: 1,
      },
    },
    orderBy: { name: 'asc' as const },
  });

  return {
    month,
    year,
    students: students.map((s) => {
      const fee = (s.fees[0] as { id: string; amount_due: unknown; discount: unknown; amount_paid: unknown; status: string } | undefined) ?? null;
      return {
        student_id: s.id,
        student_name: s.name,
        parent_mobile: s.parent_mobile,
        batch_name: s.batch?.name ?? null,
        default_fee: Number(s.default_fee),
        fee_record_id: fee?.id ?? null,
        amount_due: fee ? Number(fee.amount_due) : Number(s.default_fee),
        discount: fee ? Number(fee.discount) : 0,
        amount_paid: fee ? Number(fee.amount_paid) : 0,
        status: fee?.status ?? 'PENDING',
      };
    }),
  };
}
