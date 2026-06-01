import { Response } from 'express';

// ── Success response shape ────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: true;
  message: string;
  data: T;
}

export interface PaginatedResponse<T = unknown> {
  success: true;
  message: string;
  data: T[];
  pagination: Pagination;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

// ── Core send helpers ─────────────────────────────────────────────────────────

export function success<T>(res: Response, data: T, message = 'Success', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  } satisfies ApiResponse<T>);
}

export function paginated<T>(
  res: Response,
  data: T[],
  pagination: Pagination,
  message = 'Success',
) {
  return res.status(200).json({
    success: true,
    message,
    data,
    pagination,
  } satisfies PaginatedResponse<T>);
}

// ── Semantic convenience helpers (OLA-inspired ResponseHelpers) ───────────────

export const ResponseHelpers = {
  /** 200 — fetch / generic success */
  ok: <T>(res: Response, message: string, data: T) => success(res, data, message, 200),

  /** 201 — new resource created */
  created: <T>(res: Response, message: string, data: T) => success(res, data, message, 201),

  /** 200 — resource updated */
  updated: <T>(res: Response, message: string, data: T) => success(res, data, message, 200),

  /** 200 — resource deleted */
  deleted: (res: Response, message: string) => success(res, null, message, 200),

  /** 200 — paginated list */
  paginated: <T>(res: Response, message: string, data: T[], pagination: Pagination) =>
    paginated(res, data, pagination, message),
};
