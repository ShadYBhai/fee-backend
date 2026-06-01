export function generateWhatsAppLink(mobile: string, message: string): string {
  // Strip non-digit characters
  let cleanMobile = mobile.replace(/\D/g, '');
  // If 10 digits, prefix 91 (India)
  if (cleanMobile.length === 10) {
    cleanMobile = `91${cleanMobile}`;
  }
  const encodedText = encodeURIComponent(message);
  return `https://wa.me/${cleanMobile}?text=${encodedText}`;
}
