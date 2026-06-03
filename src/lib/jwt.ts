import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface TokenPayload {
  ownerId: string;
}

// Cast jwt.sign to a plain signature to avoid the branded `StringValue` type
// mismatch introduced in newer @types/jsonwebtoken. Runtime behaviour is unchanged.
const sign = jwt.sign as (payload: object, secret: string, options: object) => string;

export function generateAccessToken(ownerId: string): string {
  return sign({ ownerId }, env.JWT_SECRET, { expiresIn: '15m' });
}

export function generateRefreshToken(ownerId: string): string {
  return sign({ ownerId }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
}

export interface MagicTokenPayload {
  ownerId: string;
  month: number;
  year: number;
  type: 'magic_reminder';
}

export function generateMagicToken(ownerId: string, month: number, year: number): string {
  return sign({ ownerId, month, year, type: 'magic_reminder' }, env.JWT_SECRET, { expiresIn: '7d' });
}

export function verifyMagicToken(token: string): MagicTokenPayload {
  const payload = jwt.verify(token, env.JWT_SECRET) as MagicTokenPayload;
  if (payload.type !== 'magic_reminder') {
    throw new Error('Invalid token type');
  }
  return payload;
}
