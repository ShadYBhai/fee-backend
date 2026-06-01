/**
 * Typed error codes for FeeFlow backend.
 * Inspired by OLA's BackendError pattern — adapted for simplicity.
 */
export type AppErrorCode =
  // Auth
  | 'OTP_INVALID'
  | 'OTP_EXPIRED'
  | 'UNAUTHORIZED'
  // Resource
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'FORBIDDEN'
  // Validation
  | 'VALIDATION_ERROR'
  // Business logic
  | 'PLAN_LIMIT_EXCEEDED'
  | 'PLAN_EXPIRED'
  | 'BATCH_HAS_STUDENTS'
  | 'STUDENT_INACTIVE'
  // Rate limiting
  | 'RATE_LIMITED'
  // Server
  | 'INTERNAL_ERROR';

const statusMap: Record<AppErrorCode, number> = {
  OTP_INVALID: 400,
  OTP_EXPIRED: 400,
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PLAN_LIMIT_EXCEEDED: 403,
  PLAN_EXPIRED: 403,
  BATCH_HAS_STUDENTS: 409,
  STUDENT_INACTIVE: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: AppErrorCode;
  public readonly isOperational: boolean;

  constructor(code: AppErrorCode, message: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusMap[code] ?? 500;
    this.isOperational = true;

    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}
