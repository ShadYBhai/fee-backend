import { Prisma, FeeStatus } from '@prisma/client';
import path from 'path';
import fs from 'fs/promises';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/app-error';
import { generateReceiptPDF } from '../../utils/pdf-receipt';
import { generateReceiptNumber } from '../../utils/receipt-number';
import type { RecordFeeInput, BulkRecordFeeInput, UpdateFeeInput, ListFeesQuery } from './fees.schema';

// ── Fee status calculator ─────────────────────────────────────────────────────

function calculateStatus(amountDue: number, discount: number, amountPaid: number): FeeStatus {
  const net = amountDue - discount;
  if (amountPaid <= 0) return 'PENDING';
  if (amountPaid >= net) return 'PAID';
  return 'PARTIAL';
}

// ── Months covered ────────────────────────────────────────────────────────────

function calcMonthsCovered(
  monthFrom: number, yearFrom: number,
  monthTo: number, yearTo: number,
): number {
  return (yearTo - yearFrom) * 12 + (monthTo - monthFrom) + 1;
}

// ── PDF receipt directory ─────────────────────────────────────────────────────

const RECEIPT_DIR = path.join(process.cwd(), 'uploads', 'receipts');

async function ensureReceiptDir() {
  await fs.mkdir(RECEIPT_DIR, { recursive: true });
}

// ── List fee records ──────────────────────────────────────────────────────────

export async function listFees(ownerId: string, query: ListFeesQuery) {
  const { student_id, status, month, year, page, limit } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.FeeRecordWhereInput = {
    owner_id: ownerId,
    ...(student_id ? { student_id } : {}),
    ...(status ? { status } : {}),
    ...(month && year
      ? {
          year_from: { lte: year },
          year_to: { gte: year },
          month_from: { lte: month },
          month_to: { gte: month },
        }
      : {}),
  };

  const [fees, total] = await Promise.all([
    prisma.feeRecord.findMany({
      where,
      include: {
        student: { select: { id: true, name: true, parent_mobile: true } },
      },
      orderBy: { created_at: 'desc' },
      skip,
      take: limit,
    }),
    prisma.feeRecord.count({ where }),
  ]);

  return { fees, total, page, limit, pages: Math.ceil(total / limit) };
}

// ── Get one fee record ────────────────────────────────────────────────────────

export async function getFeeRecord(ownerId: string, feeId: string) {
  const fee = await prisma.feeRecord.findFirst({
    where: { id: feeId, owner_id: ownerId },
    include: {
      student: { select: { id: true, name: true, parent_mobile: true } },
    },
  });
  if (!fee) throw new AppError('NOT_FOUND', 'Fee record not found.');
  return fee;
}

// ── Record payment ────────────────────────────────────────────────────────────

export async function recordFee(ownerId: string, data: RecordFeeInput) {
  // Verify student belongs to owner
  const student = await prisma.student.findFirst({
    where: { id: data.student_id, owner_id: ownerId },
    include: { owner: true },
  });
  if (!student) throw new AppError('NOT_FOUND', 'Student not found.');
  if (student.status === 'INACTIVE') {
    throw new AppError('STUDENT_INACTIVE', 'Cannot record fee for an inactive student.');
  }

  const monthsCovered = calcMonthsCovered(
    data.month_from, data.year_from,
    data.month_to, data.year_to,
  );

  const amountDue = Number(data.amount_due);
  const discount = Number(data.discount ?? 0);
  const amountPaid = Number(data.amount_paid);
  const status = calculateStatus(amountDue, discount, amountPaid);
  const paymentDate = data.payment_date ?? new Date();

  // Create fee record
  const fee = await prisma.feeRecord.create({
    data: {
      student_id: data.student_id,
      owner_id: ownerId,
      month_from: data.month_from,
      year_from: data.year_from,
      month_to: data.month_to,
      year_to: data.year_to,
      months_covered: monthsCovered,
      amount_due: amountDue,
      discount,
      amount_paid: amountPaid,
      payment_mode: data.payment_mode ?? null,
      payment_date: paymentDate,
      notes: data.notes ?? null,
      status,
    },
    include: {
      student: { select: { id: true, name: true } },
    },
  });

  // Auto-generate PDF receipt if PAID
  if (status === 'PAID') {
    try {
      await generateAndSaveReceipt(fee.id, ownerId, student, fee, paymentDate);
    } catch (err) {
      // Non-fatal: receipt generation failure shouldn't rollback the payment
      console.error('Receipt generation failed:', err);
    }
  }

  return await prisma.feeRecord.findUnique({
    where: { id: fee.id },
    include: { student: { select: { id: true, name: true, parent_mobile: true } } },
  });
}

// ── Update fee record (re-calculates status) ──────────────────────────────────

export async function updateFeeRecord(ownerId: string, feeId: string, data: UpdateFeeInput) {
  const fee = await prisma.feeRecord.findFirst({ where: { id: feeId, owner_id: ownerId } });
  if (!fee) throw new AppError('NOT_FOUND', 'Fee record not found.');

  const amountDue = Number(fee.amount_due);
  const discount = data.discount !== undefined ? Number(data.discount) : Number(fee.discount);
  const amountPaid = data.amount_paid !== undefined ? Number(data.amount_paid) : Number(fee.amount_paid);
  const newStatus = calculateStatus(amountDue, discount, amountPaid);

  const updated = await prisma.feeRecord.update({
    where: { id: feeId },
    data: {
      ...data,
      status: newStatus,
    },
    include: {
      student: { select: { id: true, name: true, parent_mobile: true } },
    },
  });

  // Generate receipt if status just became PAID and no receipt yet
  if (newStatus === 'PAID' && !fee.receipt_url) {
    try {
      const student = await prisma.student.findUnique({
        where: { id: fee.student_id },
        include: { owner: true },
      });
      if (student) {
        await generateAndSaveReceipt(feeId, ownerId, student, updated, data.payment_date ?? new Date());
      }
    } catch (err) {
      console.error('Receipt generation failed:', err);
    }
  }

  return updated;
}

// ── Download receipt ──────────────────────────────────────────────────────────

export async function getReceiptPath(ownerId: string, feeId: string): Promise<string> {
  const fee = await prisma.feeRecord.findFirst({ where: { id: feeId, owner_id: ownerId } });
  if (!fee) throw new AppError('NOT_FOUND', 'Fee record not found.');
  if (!fee.receipt_url) throw new AppError('NOT_FOUND', 'Receipt not yet generated for this fee record.');
  return fee.receipt_url;
}

// ── Bulk record payments ──────────────────────────────────────────────────────

export async function recordBulkFees(ownerId: string, data: BulkRecordFeeInput) {
  const monthsCovered = calcMonthsCovered(
    data.month_from, data.year_from,
    data.month_to, data.year_to,
  );

  // Verify all students belong to owner and are active
  const students = await prisma.student.findMany({
    where: { id: { in: data.student_ids }, owner_id: ownerId },
    include: { owner: true },
  });

  const found = new Set(students.map((s) => s.id));
  const missing = data.student_ids.filter((id) => !found.has(id));
  if (missing.length > 0) {
    throw new AppError('NOT_FOUND', `Students not found: ${missing.join(', ')}`);
  }
  const inactive = students.filter((s) => s.status === 'INACTIVE');
  if (inactive.length > 0) {
    throw new AppError('STUDENT_INACTIVE', `Inactive students: ${inactive.map((s) => s.name).join(', ')}`);
  }

  const paymentDate = data.payment_date ?? new Date();
  const discount = Number(data.discount ?? 0);

  // Find students who already have a fee record for this period
  const existingRecords = await prisma.feeRecord.findMany({
    where: {
      owner_id: ownerId,
      student_id: { in: students.map((s) => s.id) },
      year_from: { lte: data.year_to },
      year_to: { gte: data.year_from },
      month_from: { lte: data.month_to },
      month_to: { gte: data.month_from },
    },
    select: { student_id: true, status: true },
  });
  const alreadyRecorded = new Map(existingRecords.map((r) => [r.student_id, r.status]));

  const skipped: Array<{ student_id: string; student_name: string; reason: string }> = [];
  const toCreate = students.filter((s) => {
    const existing = alreadyRecorded.get(s.id);
    if (existing) {
      skipped.push({
        student_id: s.id,
        student_name: s.name,
        reason: existing === 'PAID' ? 'Already paid' : 'Has existing record — record individually',
      });
      return false;
    }
    return true;
  });

  const created = await Promise.all(
    toCreate.map(async (student) => {
      const amountDue = Number(student.default_fee) * monthsCovered;
      // Bulk always records full payment per student
      const amountPaid = Math.max(0, amountDue - discount);
      const status: FeeStatus = 'PAID';

      const fee = await prisma.feeRecord.create({
        data: {
          student_id: student.id,
          owner_id: ownerId,
          month_from: data.month_from,
          year_from: data.year_from,
          month_to: data.month_to,
          year_to: data.year_to,
          months_covered: monthsCovered,
          amount_due: amountDue,
          discount,
          amount_paid: amountPaid,
          payment_mode: data.payment_mode ?? null,
          payment_date: paymentDate,
          notes: data.notes ?? null,
          status,
        },
        include: { student: { select: { id: true, name: true } } },
      });

      if (status === 'PAID') {
        try {
          await generateAndSaveReceipt(fee.id, ownerId, student, fee, paymentDate);
        } catch {
          // Non-fatal
        }
      }

      return { fee_id: fee.id, student_id: student.id, student_name: student.name, status };
    }),
  );

  return { count: created.length, records: created, skipped };
}

// ── Internal: generate and save receipt ──────────────────────────────────────

async function generateAndSaveReceipt(
  feeId: string,
  ownerId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  student: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fee: any,
  paymentDate: Date,
) {
  await ensureReceiptDir();

  const receiptNumber = await generateReceiptNumber(fee.month_to ?? fee.month_from, fee.year_to ?? fee.year_from);
  const fileName = `${receiptNumber.replace(/-/g, '_')}.pdf`;
  const filePath = path.join(RECEIPT_DIR, fileName);

  const owner = student.owner ?? await prisma.owner.findUnique({ where: { id: ownerId } });

  const pdfBytes = await generateReceiptPDF({
    instituteName: owner?.institute_name ?? 'FeeFlow Institute',
    logoUrl: owner?.logo_url,
    receiptNumber,
    date: paymentDate,
    studentName: student.name,
    monthFrom: fee.month_from,
    yearFrom: fee.year_from,
    monthTo: fee.month_to,
    yearTo: fee.year_to,
    monthsCovered: fee.months_covered,
    amountDue: fee.amount_due,
    discount: fee.discount,
    amountPaid: fee.amount_paid,
    paymentMode: fee.payment_mode ?? 'CASH',
    notes: fee.notes,
  });

  await fs.writeFile(filePath, pdfBytes);

  await prisma.feeRecord.update({
    where: { id: feeId },
    data: { receipt_number: receiptNumber, receipt_url: filePath },
  });
}
