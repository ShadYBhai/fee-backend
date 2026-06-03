import { env } from '../config/env';
import { logger } from './logger';

/**
 * Send a Wati WhatsApp template message to a single number.
 *
 * Wati endpoint: POST {WATI_API_URL}/api/v1/sendTemplateMessage?whatsappNumber={number}
 * Body: { template_name, broadcast_name, parameters: [{ name, value }] }
 *
 * Returns true on success, false if Wati is not configured or call fails.
 * Never throws — callers should proceed even if WhatsApp notification fails.
 */
export async function sendWatiTemplate(
  whatsappNumber: string,
  templateName: string,
  parameters: Array<{ name: string; value: string }>,
): Promise<boolean> {
  if (!env.WATI_API_URL || !env.WATI_API_TOKEN) {
    logger.warn('Wati not configured — skipping WhatsApp notification');
    return false;
  }

  // Normalize number: strip non-digits, prefix 91 if 10 digits
  let clean = whatsappNumber.replace(/\D/g, '');
  if (clean.length === 10) clean = `91${clean}`;

  const url = `${env.WATI_API_URL}/api/v1/sendTemplateMessage?whatsappNumber=${clean}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.WATI_API_TOKEN}`,
      },
      body: JSON.stringify({
        template_name: templateName,
        broadcast_name: `feeflow_${templateName}_${Date.now()}`,
        parameters,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      logger.error({ status: res.status, body: text }, 'Wati API error');
      return false;
    }

    logger.info({ whatsappNumber: clean, templateName }, 'Wati message sent');
    return true;
  } catch (err) {
    logger.error({ err }, 'Wati request failed');
    return false;
  }
}
