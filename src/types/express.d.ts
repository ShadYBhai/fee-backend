import { Owner } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      owner?: Owner;
      magic?: { month: number; year: number };
    }
  }
}
