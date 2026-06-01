import type { Request, Response } from 'express';
import path from 'path';
import { createHandler } from '../../utils/handler';
import { ResponseHelpers } from '../../utils/api-response';
import { AppError } from '../../utils/app-error';
import { sendOtpSchema, verifyOtpSchema, updateProfileSchema } from './auth.schema';
import * as AuthService from './auth.service';

/**
 * POST /api/v1/auth/send-otp
 * Public. Sends OTP to the given mobile number.
 */
export const sendOtp = createHandler(
  { body: sendOtpSchema },
  async (req, res) => {
    await AuthService.sendOtp(req.body.mobile);
    ResponseHelpers.ok(res, 'OTP sent successfully. Valid for 5 minutes.', null);
  },
);

/**
 * POST /api/v1/auth/verify-otp
 * Public. Verifies OTP, returns JWT tokens.
 */
export const verifyOtp = createHandler(
  { body: verifyOtpSchema },
  async (req, res) => {
    const { accessToken, refreshToken, isNewOwner } = await AuthService.verifyOtp(
      req.body.mobile,
      req.body.otp,
    );
    ResponseHelpers.ok(res, isNewOwner ? 'Account created. Welcome to FeeFlow!' : 'Login successful.', {
      accessToken,
      refreshToken,
      isNewOwner,
    });
  },
);

/**
 * GET /api/v1/auth/me
 * Protected. Returns the authenticated owner's profile.
 */
export const getMe = createHandler(async (req: Request, res: Response) => {
  const profile = await AuthService.getProfile(req.owner!.id);
  ResponseHelpers.ok(res, 'Profile fetched.', profile);
});

/**
 * PATCH /api/v1/auth/profile
 * Protected. Updates name and institute_name.
 */
export const updateProfile = createHandler(
  { body: updateProfileSchema },
  async (req, res) => {
    const updated = await AuthService.updateProfile(req.owner!.id, req.body);
    ResponseHelpers.updated(res, 'Profile updated.', updated);
  },
);

/**
 * POST /api/v1/auth/logo
 * Protected. Uploads institute logo (multipart/form-data, field: logo).
 * Handled by multer middleware — file available on req.file.
 */
export async function uploadLogo(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    throw new AppError('VALIDATION_ERROR', 'No file uploaded. Send a JPG, PNG, or WebP image in the "logo" field.');
  }

  // Build a URL path that the frontend can use to fetch the logo
  const relativePath = `/uploads/logos/${path.basename(req.file.path)}`;
  const updated = await AuthService.updateLogoUrl(req.owner!.id, relativePath);

  ResponseHelpers.updated(res, 'Logo uploaded successfully.', updated);
}
