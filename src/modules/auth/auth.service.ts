import { prisma } from '../../lib/prisma';
import { redis } from '../../lib/redis';
import { sendOTP, verifyOTP } from '../../lib/twilio';
import { generateAccessToken, generateRefreshToken } from '../../lib/jwt';
import { AppError } from '../../utils/app-error';
import type { UpdateProfileInput } from './auth.schema';

const OTP_TTL_SECONDS = 5 * 60; // 5 minutes
const OTP_KEY = (mobile: string) => `otp:${mobile}`;

// ── Send OTP ──────────────────────────────────────────────────────────────────

export async function sendOtp(mobile: string): Promise<void> {
  await sendOTP(mobile); // delegates to twilio.ts (mock-safe)

  // Store a flag in Redis so we know we sent an OTP for this mobile.
  // The actual OTP code is handled by Twilio Verify — in mock mode
  // twilio.ts accepts "123456" as the magic OTP.
  await redis.setex(OTP_KEY(mobile), OTP_TTL_SECONDS, 'pending');
}

// ── Verify OTP + issue tokens ─────────────────────────────────────────────────

export async function verifyOtp(
  mobile: string,
  otp: string,
): Promise<{ accessToken: string; refreshToken: string; isNewOwner: boolean }> {
  // Check if we actually sent an OTP for this mobile
  const pending = await redis.get(OTP_KEY(mobile));
  if (!pending) {
    throw new AppError('OTP_EXPIRED', 'OTP has expired or was never requested. Please request a new one.');
  }

  // Verify with Twilio (or mock)
  const isValid = await verifyOTP(mobile, otp);
  if (!isValid) {
    throw new AppError('OTP_INVALID', 'The OTP you entered is incorrect.');
  }

  // Clear OTP from Redis
  await redis.del(OTP_KEY(mobile));

  // Upsert owner — first login creates the account automatically
  const existing = await prisma.owner.findUnique({ where: { mobile } });
  const isNewOwner = !existing;

  const owner = await prisma.owner.upsert({
    where: { mobile },
    update: {}, // nothing to update on login
    create: { mobile },
  });

  const accessToken = generateAccessToken(owner.id);
  const refreshToken = generateRefreshToken(owner.id);

  return { accessToken, refreshToken, isNewOwner };
}

// ── Get profile ───────────────────────────────────────────────────────────────

export async function getProfile(ownerId: string) {
  const owner = await prisma.owner.findUnique({
    where: { id: ownerId },
    select: {
      id: true,
      name: true,
      mobile: true,
      institute_name: true,
      logo_url: true,
      upi_id: true,
      plan: true,
      plan_expiry: true,
      created_at: true,
    },
  });

  if (!owner) {
    throw new AppError('NOT_FOUND', 'Owner account not found.');
  }

  return owner;
}

// ── Update logo URL ───────────────────────────────────────────────────────────

export async function updateLogoUrl(ownerId: string, logoUrl: string) {
  return prisma.owner.update({
    where: { id: ownerId },
    data: { logo_url: logoUrl },
    select: { id: true, logo_url: true },
  });
}

// ── Update profile ────────────────────────────────────────────────────────────

export async function updateProfile(ownerId: string, data: UpdateProfileInput) {
  const owner = await prisma.owner.update({
    where: { id: ownerId },
    data: {
      name: data.name,
      institute_name: data.institute_name,
      upi_id: data.upi_id ?? null,
    },
    select: {
      id: true,
      name: true,
      mobile: true,
      institute_name: true,
      logo_url: true,
      upi_id: true,
      plan: true,
      plan_expiry: true,
    },
  });

  return owner;
}
