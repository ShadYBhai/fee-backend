import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/app-error';
import { monthName } from '../../utils/date';
import { formatMoney } from '../../utils/money';
import { generateWhatsAppLink } from '../../utils/whatsapp-message';
import { generateMagicToken } from '../../lib/jwt';
import { sendWatiTemplate } from '../../lib/wati';
import { env } from '../../config/env';
import type { GenerateReminderInput, GenerateBulkReminderInput, ListRemindersQuery } from './reminders.schema';

// ── Build reminder message ─────────────────────────────────────────────────────

function buildReminderMessage(
  studentName: string,
  amountPending: number,
  month: number,
  year: number,
  instituteName: string,
  ownerMobile?: string | null,
  upiId?: string | null,
): string {
  const callLine = ownerMobile ? `\nCall: *${ownerMobile}*` : '';
  const upiLine = upiId ? `\nPay via UPI: *${upiId}*` : '';
  return `Dear Parent,\n\n*${formatMoney(amountPending)}* fee for *${studentName}* is pending for ${monthName(month)} ${year}.\nPlease contact *${instituteName}*.${callLine}${upiLine}\nThank you. 🙏`;
}

// ── Single reminder ────────────────────────────────────────────────────────────

export async function generateReminder(ownerId: string, input: GenerateReminderInput) {
  const owner = await prisma.owner.findUnique({ where: { id: ownerId } });
  if (!owner) throw new AppError('NOT_FOUND', 'Owner not found.');

  // Verify fee record belongs to this owner
  const feeRecord = await prisma.feeRecord.findFirst({
    where: { id: input.fee_record_id, owner_id: ownerId, student_id: input.student_id },
    include: { student: true },
  });
  if (!feeRecord) throw new AppError('NOT_FOUND', 'Fee record not found.');

  if (feeRecord.status === 'PAID') {
    throw new AppError('CONFLICT', 'This fee is already marked as paid. No reminder needed.');
  }

  const amountPending = Number(feeRecord.amount_due) - Number(feeRecord.discount) - Number(feeRecord.amount_paid);
  const message = buildReminderMessage(
    feeRecord.student.name,
    amountPending,
    feeRecord.month_from,
    feeRecord.year_from,
    owner.institute_name ?? 'Your Coaching Center',
    owner.mobile,
    owner.upi_id,
  );

  const whatsappLink = generateWhatsAppLink(feeRecord.student.parent_mobile, message);

  // Log the reminder
  const reminder = await prisma.reminder.create({
    data: {
      student_id: input.student_id,
      owner_id: ownerId,
      fee_record_id: input.fee_record_id,
      message,
      channel: 'whatsapp',
    },
  });

  return {
    reminder_id: reminder.id,
    student_name: feeRecord.student.name,
    parent_mobile: feeRecord.student.parent_mobile,
    amount_pending: amountPending,
    message,
    whatsapp_link: whatsappLink,
  };
}

// ── Bulk reminders (all pending/partial for a month) ──────────────────────────

export async function generateBulkReminders(ownerId: string, input: GenerateBulkReminderInput) {
  const owner = await prisma.owner.findUnique({ where: { id: ownerId } });
  if (!owner) throw new AppError('NOT_FOUND', 'Owner not found.');

  // Find all PENDING or PARTIAL fee records that overlap with this month/year
  const feeRecords = await prisma.feeRecord.findMany({
    where: {
      owner_id: ownerId,
      status: { in: ['PENDING', 'PARTIAL'] },
      // Records that cover this month: month_from <= month AND month_to >= month (same year)
      // Simplified: year_from <= year AND year_to >= year
      year_from: { lte: input.year },
      year_to: { gte: input.year },
    },
    include: { student: { select: { id: true, name: true, parent_mobile: true, status: true } } },
  });

  // Filter out inactive students
  const activeRecords = feeRecords.filter((f) => f.student.status === 'ACTIVE');

  if (activeRecords.length === 0) {
    return { count: 0, reminders: [] };
  }

  const results = await Promise.all(
    activeRecords.map(async (feeRecord) => {
      const amountPending =
        Number(feeRecord.amount_due) - Number(feeRecord.discount) - Number(feeRecord.amount_paid);
      const message = buildReminderMessage(
        feeRecord.student.name,
        amountPending,
        feeRecord.month_from,
        feeRecord.year_from,
        owner.institute_name ?? 'Your Coaching Center',
        owner.mobile,
        owner.upi_id,
      );
      const whatsappLink = generateWhatsAppLink(feeRecord.student.parent_mobile, message);

      // Log reminder
      await prisma.reminder.create({
        data: {
          student_id: feeRecord.student_id,
          owner_id: ownerId,
          fee_record_id: feeRecord.id,
          message,
          channel: 'whatsapp',
        },
      });

      return {
        student_id: feeRecord.student_id,
        student_name: feeRecord.student.name,
        parent_mobile: feeRecord.student.parent_mobile,
        amount_pending: amountPending,
        message,
        whatsapp_link: whatsappLink,
      };
    }),
  );

  return { count: results.length, reminders: results };
}

// ── List reminder history ─────────────────────────────────────────────────────

export async function listReminders(ownerId: string, query: ListRemindersQuery) {
  const { student_id, page, limit } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.ReminderWhereInput = {
    owner_id: ownerId,
    ...(student_id ? { student_id } : {}),
  };

  const [reminders, total] = await Promise.all([
    prisma.reminder.findMany({
      where,
      include: {
        student: { select: { id: true, name: true } },
      },
      orderBy: { sent_at: 'desc' },
      skip,
      take: limit,
    }),
    prisma.reminder.count({ where }),
  ]);

  return { reminders, total, page, limit, pages: Math.ceil(total / limit) };
}

// ── Monthly summary (used by magic link) ─────────────────────────────────────

export interface MonthlySummaryStudent {
  student_id: string;
  student_name: string;
  parent_mobile: string;
  batch_name: string | null;
  fee_record_id: string;
  status: string;
  amount_due: number;
  discount: number;
  amount_paid: number;
  balance: number;
  whatsapp_link: string;
}

export async function getMonthlySummary(ownerId: string, month: number, year: number) {
  const owner = await prisma.owner.findUnique({ where: { id: ownerId } });
  if (!owner) throw new AppError('NOT_FOUND', 'Owner not found.');

  const feeRecords = await prisma.feeRecord.findMany({
    where: {
      owner_id: ownerId,
      status: { in: ['PENDING', 'PARTIAL'] },
      month_from: { lte: month },
      month_to: { gte: month },
      year_from: { lte: year },
      year_to: { gte: year },
    },
    include: {
      student: {
        select: {
          id: true, name: true, parent_mobile: true, status: true,
          batch: { select: { name: true } },
        },
      },
    },
    orderBy: [{ student: { name: 'asc' } }],
  });

  const active = feeRecords.filter((f) => f.student.status === 'ACTIVE');

  const students: MonthlySummaryStudent[] = active.map((f) => {
    const amountDue = Number(f.amount_due);
    const discount = Number(f.discount);
    const amountPaid = Number(f.amount_paid);
    const balance = amountDue - discount - amountPaid;
    const message = buildReminderMessage(
      f.student.name, balance, f.month_from, f.year_from,
      owner.institute_name ?? 'Your Coaching Center', owner.mobile, owner.upi_id,
    );
    return {
      student_id: f.student_id,
      student_name: f.student.name,
      parent_mobile: f.student.parent_mobile,
      batch_name: f.student.batch?.name ?? null,
      fee_record_id: f.id,
      status: f.status,
      amount_due: amountDue,
      discount,
      amount_paid: amountPaid,
      balance,
      whatsapp_link: generateWhatsAppLink(f.student.parent_mobile, message),
    };
  });

  const totalBalance = students.reduce((sum, s) => sum + s.balance, 0);

  return {
    month,
    year,
    month_name: monthName(month),
    pending_count: students.length,
    total_pending: totalBalance,
    institute_name: owner.institute_name ?? 'Your Coaching Center',
    students,
  };
}

// ── Send monthly summary to owner via Wati ────────────────────────────────────

export async function sendSummaryToOwner(ownerId: string, month: number, year: number) {
  const owner = await prisma.owner.findUnique({ where: { id: ownerId } });
  if (!owner) throw new AppError('NOT_FOUND', 'Owner not found.');
  if (!owner.mobile) throw new AppError('VALIDATION_ERROR', 'Owner mobile not set.');

  const summary = await getMonthlySummary(ownerId, month, year);
  const magicToken = generateMagicToken(ownerId, month, year);
  const magicLink = `${env.APP_URL}/reminders?token=${magicToken}`;

  const sent = await sendWatiTemplate(owner.mobile, 'owner_monthly_summary', [
    { name: 'owner_name', value: owner.name ?? '' },
    { name: 'institute_name', value: owner.institute_name ?? 'Your Institute' },
    { name: 'month_year', value: `${monthName(month)} ${year}` },
    { name: 'pending_count', value: String(summary.pending_count) },
    { name: 'total_pending', value: formatMoney(summary.total_pending) },
    { name: 'magic_link', value: magicLink },
  ]);

  return { sent, magic_link: magicLink, pending_count: summary.pending_count };
}

// ── Export CSV ────────────────────────────────────────────────────────────────

export async function exportMonthlyCSV(ownerId: string, month: number, year: number): Promise<string> {
  const summary = await getMonthlySummary(ownerId, month, year);

  const header = 'Student Name,Parent Mobile,Batch,Status,Fee Charged,Discount,Paid,Balance Due';
  const rows = summary.students.map((s) =>
    [
      `"${s.student_name}"`,
      s.parent_mobile,
      `"${s.batch_name ?? ''}"`,
      s.status,
      s.amount_due,
      s.discount,
      s.amount_paid,
      s.balance,
    ].join(','),
  );

  return [header, ...rows].join('\n');
}
