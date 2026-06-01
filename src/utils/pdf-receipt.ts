import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { formatMoney } from './money';
import { monthName } from './date';

interface ReceiptData {
  instituteName: string;
  logoUrl?: string | null;
  receiptNumber: string;
  date: Date;
  studentName: string;
  monthFrom: number;
  yearFrom: number;
  monthTo: number;
  yearTo: number;
  monthsCovered: number;
  amountDue: number | string | any;
  discount: number | string | any;
  amountPaid: number | string | any;
  paymentMode: string;
  notes?: string | null;
}

export async function generateReceiptPDF(data: ReceiptData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([400, 600]);
  const { width, height } = page.getSize();

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Draw background border
  page.drawRectangle({
    x: 10,
    y: 10,
    width: width - 20,
    height: height - 20,
    borderColor: rgb(0.1, 0.4, 0.8),
    borderWidth: 2,
  });

  // Header Banner
  page.drawRectangle({
    x: 12,
    y: height - 60,
    width: width - 24,
    height: 48,
    color: rgb(0.1, 0.4, 0.8),
  });

  page.drawText(data.instituteName || 'FEEFLOW INSTITUTE', {
    x: 25,
    y: height - 42,
    size: 16,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  page.drawText('PAYMENT RECEIPT', {
    x: width - 150,
    y: height - 42,
    size: 12,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  // Metadata block
  const dateStr = data.date.toLocaleDateString('en-IN');
  page.drawText(`Receipt No: ${data.receiptNumber}`, { x: 25, y: height - 90, size: 10, font: fontBold });
  page.drawText(`Date: ${dateStr}`, { x: width - 150, y: height - 90, size: 10, font });

  page.drawLine({
    start: { x: 20, y: height - 105 },
    end: { x: width - 20, y: height - 105 },
    thickness: 1,
    color: rgb(0.8, 0.8, 0.8),
  });

  // Student Details
  page.drawText('STUDENT DETAILS', { x: 25, y: height - 130, size: 11, font: fontBold, color: rgb(0.1, 0.4, 0.8) });
  page.drawText(`Student Name:  ${data.studentName}`, { x: 25, y: height - 155, size: 10, font: fontBold });
  
  const fromName = monthName(data.monthFrom);
  const toName = monthName(data.monthTo);
  const periodStr = data.monthFrom === data.monthTo && data.yearFrom === data.yearTo
    ? `${fromName} ${data.yearFrom}`
    : `${fromName} ${data.yearFrom} - ${toName} ${data.yearTo}`;

  page.drawText(`Fee Period:      ${periodStr}`, { x: 25, y: height - 175, size: 10, font });
  page.drawText(`Months Billed:  ${data.monthsCovered}`, { x: 25, y: height - 195, size: 10, font });

  page.drawLine({
    start: { x: 20, y: height - 215 },
    end: { x: width - 20, y: height - 215 },
    thickness: 1,
    color: rgb(0.8, 0.8, 0.8),
  });

  // Payment Breakdown
  page.drawText('PAYMENT BREAKDOWN', { x: 25, y: height - 240, size: 11, font: fontBold, color: rgb(0.1, 0.4, 0.8) });

  let y = height - 270;
  const numDue = parseFloat(String(data.amountDue)) || 0;
  const numDiscount = parseFloat(String(data.discount)) || 0;
  const numPaid = parseFloat(String(data.amountPaid)) || 0;

  const items = [
    { label: 'Amount Due:', value: formatMoney(numDue) },
    { label: 'Discount Offered:', value: `- ${formatMoney(numDiscount)}` },
    { label: 'Total Amount Payable:', value: formatMoney(numDue - numDiscount), bold: true },
    { label: 'Amount Received:', value: formatMoney(numPaid), bold: true, color: rgb(0.1, 0.6, 0.2) },
    { label: 'Payment Mode:', value: data.paymentMode },
  ];

  for (const item of items) {
    page.drawText(item.label, { x: 25, y, size: 10, font: item.bold ? fontBold : font });
    page.drawText(item.value, {
      x: width - 150,
      y,
      size: 10,
      font: item.bold ? fontBold : font,
      color: item.color || rgb(0, 0, 0),
    });
    y -= 20;
  }

  if (data.notes) {
    y -= 10;
    page.drawText(`Notes: ${data.notes}`, { x: 25, y, size: 8, font, color: rgb(0.4, 0.4, 0.4) });
  }

  // Footer Banner / Signature / Thank you message
  page.drawLine({
    start: { x: 20, y: 70 },
    end: { x: width - 20, y: 70 },
    thickness: 1,
    color: rgb(0.8, 0.8, 0.8),
  });

  page.drawText('Thank you for your payment!', {
    x: width / 2 - 80,
    y: 50,
    size: 10,
    font: fontBold,
    color: rgb(0.1, 0.4, 0.8),
  });

  page.drawText('This is a computer-generated receipt, no signature required.', {
    x: width / 2 - 130,
    y: 30,
    size: 7,
    font,
    color: rgb(0.5, 0.5, 0.5),
  });

  return await pdfDoc.save();
}
