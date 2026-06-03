import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.string().default('development'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // Comma-separated allowed origins, e.g. "https://feeflow.vercel.app,http://localhost:5173"
  // Set to * to allow all origins (not recommended in production)
  CORS_ORIGIN: z.string().default('*'),

  // Wati WhatsApp Business API (optional — omit to disable owner notifications)
  WATI_API_URL: z.string().url().optional(),
  WATI_API_TOKEN: z.string().optional(),

  // Public app URL for magic links
  APP_URL: z.string().url().default('https://app.feeflow.in'),

  // Razorpay (optional — omit to use mock billing)
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().default('mock_webhook_secret'),

  // Twilio (optional — omit to use mock OTP 123456)
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
});

export const env = schema.parse(process.env);
