export function getCurrentMonth(): number {
  return new Date().getMonth() + 1; // 1-12
}

export function getCurrentYear(): number {
  return new Date().getFullYear();
}

export function monthName(month: number): string {
  const months = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  return months[month - 1] || '';
}
