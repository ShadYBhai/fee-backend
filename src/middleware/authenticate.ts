import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { AppError } from '../utils/app-error';

/**
 * authenticate middleware
 *
 * Reads Bearer token from Authorization header,
 * verifies JWT, loads Owner from DB, and attaches
 * it to req.owner for downstream use.
 *
 * Every protected route goes through this. This is also
 * how multi-tenant isolation is enforced — req.owner.id
 * is always the authenticated owner, and every service
 * must filter by it.
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppError('UNAUTHORIZED', 'No token provided. Please log in.');
    }

    const token = authHeader.slice(7);
    const payload = verifyToken(token);

    const owner = await prisma.owner.findUnique({
      where: { id: payload.ownerId },
    });

    if (!owner) {
      throw new AppError('UNAUTHORIZED', 'Account not found. Please log in again.');
    }

    req.owner = owner;
    next();
  } catch (err) {
    // Re-wrap JWT errors as UNAUTHORIZED
    if (err instanceof Error && err.name === 'JsonWebTokenError') {
      next(new AppError('UNAUTHORIZED', 'Invalid token. Please log in again.'));
      return;
    }
    if (err instanceof Error && err.name === 'TokenExpiredError') {
      next(new AppError('UNAUTHORIZED', 'Token has expired. Please log in again.'));
      return;
    }
    next(err);
  }
}
