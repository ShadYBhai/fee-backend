import { z } from 'zod';

const indianMobile = z
  .string()
  .regex(/^[6-9]\d{9}$/, 'Must be a valid 10-digit Indian mobile number');

export const sendOtpSchema = z.object({
  mobile: indianMobile,
});

export const verifyOtpSchema = z.object({
  mobile: indianMobile,
  otp: z.string().length(6, 'OTP must be exactly 6 digits').regex(/^\d{6}$/, 'OTP must be numeric'),
});

export const updateProfileSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  institute_name: z.string().min(1, 'Institute name is required').max(200),
  upi_id: z.string().max(50).optional(),
});

export type SendOtpInput = z.infer<typeof sendOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
