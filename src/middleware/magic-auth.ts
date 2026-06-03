import type { Request, Response, NextFunction } from 'express';
import { verifyMagicToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { AppError } from '../utils/app-error';

/**
 * magic-auth middleware
 *
 * Reads `?token=` query parameter, verifies it as a magic reminder JWT,
 * loads the Owner from DB, and attaches:
 *   - req.owner  — the Owner object (same as authenticate)
 *   - req.magic  — { month, year } from the token
 *
 * Routes using this middleware are publicly accessible (no login needed)
 * but are scoped to the owner and month/year encoded in the token.
 */
export async function magicAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.query.token as string | undefined;
    if (!token) {
      throw new AppError('UNAUTHORIZED', 'Magic link token missing.');
    }

    const payload = verifyMagicToken(token);

    const owner = await prisma.owner.findUnique({ where: { id: payload.ownerId } });
    if (!owner) {
      throw new AppError('UNAUTHORIZED', 'Account not found.');
    }

    req.owner = owner;
    req.magic = { month: payload.month, year: payload.year };
    next();
  } catch (err) {
    if (err instanceof Error && err.name === 'JsonWebTokenError') {
      next(new AppError('UNAUTHORIZED', 'Invalid magic link. Please request a new one.'));
      return;
    }
    if (err instanceof Error && err.name === 'TokenExpiredError') {
      next(new AppError('UNAUTHORIZED', 'This magic link has expired. Please request a new one.'));
      return;
    }
    next(err);
  }
}
