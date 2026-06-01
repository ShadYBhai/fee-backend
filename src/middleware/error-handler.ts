import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';

import { logger } from '../lib/logger';
import { AppError } from '../utils/app-error';

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
) {
  // AppError — our typed operational errors
  if (err instanceof AppError) {
    logger.warn({ code: err.code, message: err.message, url: req.url }, 'Operational error');
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
    });
    return;
  }

  // Zod validation errors (thrown manually or from createHandler)
  if (err instanceof ZodError) {
    const details = err.issues.map((e) => ({
      path: e.path.map(String).join('.'),
      message: e.message,
    }));
    logger.warn({ details, url: req.url }, 'Validation error');
    res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      details,
    });
    return;
  }

  // Prisma known errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    logger.warn({ prismaCode: err.code, meta: err.meta, url: req.url }, 'Prisma error');

    // Unique constraint violation (e.g. duplicate receipt number, duplicate mobile)
    if (err.code === 'P2002') {
      const fields = (err.meta?.target as string[])?.join(', ') ?? 'field';
      res.status(409).json({
        success: false,
        code: 'CONFLICT',
        message: `A record with this ${fields} already exists.`,
      });
      return;
    }

    // Record not found (e.g. update/delete on missing record)
    if (err.code === 'P2025') {
      res.status(404).json({
        success: false,
        code: 'NOT_FOUND',
        message: 'The requested record was not found.',
      });
      return;
    }

    // Foreign key constraint
    if (err.code === 'P2003') {
      res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Related record does not exist.',
      });
      return;
    }

    res.status(500).json({
      success: false,
      code: 'INTERNAL_ERROR',
      message: 'A database error occurred.',
    });
    return;
  }

  // Unknown / unexpected error
  logger.error({ err, url: req.url, method: req.method }, 'Unexpected error');
  res.status(500).json({
    success: false,
    code: 'INTERNAL_ERROR',
    message: 'An unexpected error occurred.',
  });
}
