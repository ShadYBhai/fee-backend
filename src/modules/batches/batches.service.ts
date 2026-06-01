import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/app-error';
import type { CreateBatchInput, UpdateBatchInput } from './batches.schema';

// ── List all batches for an owner ─────────────────────────────────────────────

export async function listBatches(ownerId: string) {
  return prisma.batch.findMany({
    where: { owner_id: ownerId },
    include: {
      _count: { select: { students: { where: { status: 'ACTIVE' } } } },
    },
    orderBy: { created_at: 'desc' },
  });
}

// ── Get a single batch (owner-scoped) ─────────────────────────────────────────

export async function getBatch(ownerId: string, batchId: string) {
  const batch = await prisma.batch.findFirst({
    where: { id: batchId, owner_id: ownerId },
    include: {
      _count: { select: { students: { where: { status: 'ACTIVE' } } } },
    },
  });

  if (!batch) throw new AppError('NOT_FOUND', 'Batch not found.');
  return batch;
}

// ── Create batch ──────────────────────────────────────────────────────────────

export async function createBatch(ownerId: string, data: CreateBatchInput) {
  return prisma.batch.create({
    data: {
      owner_id: ownerId,
      name: data.name,
      timing: data.timing,
      subject: data.subject,
    },
  });
}

// ── Update batch ──────────────────────────────────────────────────────────────

export async function updateBatch(ownerId: string, batchId: string, data: UpdateBatchInput) {
  const batch = await prisma.batch.findFirst({ where: { id: batchId, owner_id: ownerId } });
  if (!batch) throw new AppError('NOT_FOUND', 'Batch not found.');

  return prisma.batch.update({
    where: { id: batchId },
    data,
  });
}

// ── Deactivate batch ──────────────────────────────────────────────────────────

export async function deactivateBatch(ownerId: string, batchId: string) {
  const batch = await prisma.batch.findFirst({ where: { id: batchId, owner_id: ownerId } });
  if (!batch) throw new AppError('NOT_FOUND', 'Batch not found.');

  // Cannot deactivate if active students are assigned
  const activeStudentCount = await prisma.student.count({
    where: { batch_id: batchId, status: 'ACTIVE' },
  });
  if (activeStudentCount > 0) {
    throw new AppError(
      'BATCH_HAS_STUDENTS',
      `This batch has ${activeStudentCount} active student(s). Reassign them before deactivating.`,
    );
  }

  return prisma.batch.update({
    where: { id: batchId },
    data: { status: 'INACTIVE' },
  });
}
