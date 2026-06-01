import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/app-error';
import { monthName } from '../../utils/date';
import { formatMoney } from '../../utils/money';
import { generateWhatsAppLink } from '../../utils/whatsapp-message';
import type { GenerateReminderInput, GenerateBulkReminderInput, ListRemindersQuery } from './reminders.schema';

// ── Build reminder message ─────────────────────────────────────────────────────

function buildReminderMessage(
  studentName: string,
  amountPending: number,
  month: number,
  year: number,
  instituteName: string,
  upiId?: string | null,
): string {
  const upiLine = upiId ? `\nPay via UPI: *${upiId}*` : '';
  return `Dear Parent,\n\n*${formatMoney(amountPending)}* fees pending for *${studentName}* — ${monthName(month)} ${year}.\n${upiLine}\nPlease pay at the earliest. 🙏\n— ${instituteName}`;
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
