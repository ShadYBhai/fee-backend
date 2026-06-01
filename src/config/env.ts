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
});

export const env = schema.parse(process.env);
