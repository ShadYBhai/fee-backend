import { prisma } from '../lib/prisma';

export async function generateReceiptNumber(month: number, year: number): Promise<string> {
  const prefix = `FF-${year}-${String(month).padStart(2, '0')}`;

  // Find the highest sequence number for this month/year
  const highestRecord = await prisma.feeRecord.findFirst({
    where: {
      receipt_number: {
        startsWith: prefix,
      },
    },
    orderBy: {
      receipt_number: 'desc',
    },
    select: {
      receipt_number: true,
    },
  });

  let nextSequence = 1;
  if (highestRecord && highestRecord.receipt_number) {
    const parts = highestRecord.receipt_number.split('-');
    const lastPart = parts[parts.length - 1];
    const num = parseInt(lastPart, 10);
    if (!isNaN(num)) {
      nextSequence = num + 1;
    }
  }

  const sequenceStr = String(nextSequence).padStart(4, '0');
  return `${prefix}-${sequenceStr}`;
}
