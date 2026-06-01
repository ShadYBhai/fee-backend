import { FeeStatus } from '@prisma/client';

export function formatMoney(amount: number | string | any): string {
  const num = typeof amount === 'number' ? amount : parseFloat(String(amount)) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function calculateStatus(
  due: number | string | any,
  discount: number | string | any,
  paid: number | string | any,
): FeeStatus {
  const dueVal = typeof due === 'number' ? due : parseFloat(String(due)) || 0;
  const discountVal = typeof discount === 'number' ? discount : parseFloat(String(discount)) || 0;
  const paidVal = typeof paid === 'number' ? paid : parseFloat(String(paid)) || 0;

  const targetAmount = dueVal - discountVal;

  if (paidVal >= targetAmount) {
    return 'PAID';
  } else if (paidVal > 0) {
    return 'PARTIAL';
  } else {
    return 'PENDING';
  }
}
