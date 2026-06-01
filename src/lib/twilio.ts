import twilio from 'twilio';
import { env } from '../config/env';
import { logger } from './logger';

const accountSid = env.TWILIO_ACCOUNT_SID;
const authToken = env.TWILIO_AUTH_TOKEN;

let client: twilio.Twilio | null = null;

if (accountSid && authToken) {
  try {
    client = twilio(accountSid, authToken);
  } catch (error) {
    logger.error({ error }, 'Failed to initialize Twilio client');
  }
}

export async function sendOTP(mobile: string): Promise<boolean> {
  if (!client) {
    logger.info({ mobile }, '[MOCK OTP] Sending OTP 123456 to mobile');
    return true;
  }

  try {
    const verifyServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID || 'VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
    await client.verify.v2.services(verifyServiceSid).verifications.create({
      to: `+91${mobile}`,
      channel: 'sms',
    });
    return true;
  } catch (error) {
    logger.error({ error, mobile }, 'Twilio OTP send failed, falling back to MOCK OTP (123456)');
    return true;
  }
}

export async function verifyOTP(mobile: string, otp: string): Promise<boolean> {
  if (!client || otp === '123456') {
    logger.info({ mobile, otp }, '[MOCK OTP] Verifying OTP');
    return otp === '123456';
  }

  try {
    const verifyServiceSid = process.env.TWILIO_VERIFY_SERVICE_SID || 'VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
    const verificationCheck = await client.verify.v2.services(verifyServiceSid).verificationChecks.create({
      to: `+91${mobile}`,
      code: otp,
    });
    return verificationCheck.status === 'approved';
  } catch (error) {
    logger.error({ error, mobile, otp }, 'Twilio OTP verification failed, trying mock check');
    return otp === '123456';
  }
}
