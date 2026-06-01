import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/app-error';
import type { CreateStudentInput, UpdateStudentInput, ListStudentsQuery } from './students.schema';

// ── Plan limits ───────────────────────────────────────────────────────────────

const PLAN_LIMITS = { TRIAL: 10, STARTER: 100, GROWTH: 300 } as const;

async function checkStudentLimit(ownerId: string) {
  const owner = await prisma.owner.findUnique({ where: { id: ownerId } });
  if (!owner) throw new AppError('NOT_FOUND', 'Owner not found.');

  // Check if trial expired
  if (owner.plan === 'TRIAL' && owner.plan_expiry && owner.plan_expiry < new Date()) {
    throw new AppError('PLAN_EXPIRED', 'Your free trial has expired. Please subscribe to add more students.');
  }

  const count = await prisma.student.count({
    where: { owner_id: ownerId, status: 'ACTIVE' },
  });

  const limit = PLAN_LIMITS[owner.plan];
  if (count >= limit) {
    throw new AppError(
      'PLAN_LIMIT_EXCEEDED',
      `Your ${owner.plan} plan allows a maximum of ${limit} active students. Please upgrade to add more.`,
    );
  }
}

// ── List students ─────────────────────────────────────────────────────────────

export async function listStudents(ownerId: string, query: ListStudentsQuery) {
  const { batch_id, status, page, limit } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.StudentWhereInput = {
    owner_id: ownerId,
    status,
    ...(batch_id ? { batch_id } : {}),
  };

  const [students, total] = await Promise.all([
    prisma.student.findMany({
      where,
      include: { batch: { select: { id: true, name: true } } },
      orderBy: { created_at: 'desc' },
      skip,
      take: limit,
    }),
    prisma.student.count({ where }),
  ]);

  return { students, total, page, limit, pages: Math.ceil(total / limit) };
}

// ── Get one student ───────────────────────────────────────────────────────────

export async function getStudent(ownerId: string, studentId: string) {
  const student = await prisma.student.findFirst({
    where: { id: studentId, owner_id: ownerId },
    include: { batch: { select: { id: true, name: true } } },
  });
  if (!student) throw new AppError('NOT_FOUND', 'Student not found.');
  return student;
}

// ── Create student ────────────────────────────────────────────────────────────

export async function createStudent(ownerId: string, data: CreateStudentInput) {
  await checkStudentLimit(ownerId);

  // Verify batch belongs to owner
  if (data.batch_id) {
    const batch = await prisma.batch.findFirst({
      where: { id: data.batch_id, owner_id: ownerId },
    });
    if (!batch) throw new AppError('NOT_FOUND', 'Batch not found.');
    if (batch.status === 'INACTIVE') throw new AppError('CONFLICT', 'Cannot add student to an inactive batch.');
  }

  return prisma.student.create({
    data: {
      owner_id: ownerId,
      name: data.name,
      parent_mobile: data.parent_mobile,
      batch_id: data.batch_id ?? null,
      default_fee: data.default_fee,
      admission_date: data.admission_date ?? new Date(),
    },
    include: { batch: { select: { id: true, name: true } } },
  });
}

// ── Update student ────────────────────────────────────────────────────────────

export async function updateStudent(ownerId: string, studentId: string, data: UpdateStudentInput) {
  const student = await prisma.student.findFirst({ where: { id: studentId, owner_id: ownerId } });
  if (!student) throw new AppError('NOT_FOUND', 'Student not found.');

  // Verify new batch belongs to owner
  if (data.batch_id) {
    const batch = await prisma.batch.findFirst({
      where: { id: data.batch_id, owner_id: ownerId },
    });
    if (!batch) throw new AppError('NOT_FOUND', 'Batch not found.');
  }

  return prisma.student.update({
    where: { id: studentId },
    data,
    include: { batch: { select: { id: true, name: true } } },
  });
}

// ── Deactivate student ────────────────────────────────────────────────────────

export async function deactivateStudent(ownerId: string, studentId: string) {
  const student = await prisma.student.findFirst({ where: { id: studentId, owner_id: ownerId } });
  if (!student) throw new AppError('NOT_FOUND', 'Student not found.');
  if (student.status === 'INACTIVE') throw new AppError('CONFLICT', 'Student is already inactive.');

  return prisma.student.update({
    where: { id: studentId },
    data: { status: 'INACTIVE' },
  });
}
