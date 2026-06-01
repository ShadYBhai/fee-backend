/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { z, type ZodType } from 'zod';


/**
 * Validation schema for different parts of an HTTP request.
 * Inspired by OLA's handler pattern — simplified for FeeFlow (no response validation).
 */
export type RequestSchema = {
  params?: ZodType<any>;
  query?: ZodType<any>;
  body?: ZodType<any>;
};

type InferParams<T extends RequestSchema> = T['params'] extends ZodType<any>
  ? z.infer<T['params']>
  : Record<string, string>;

type InferBody<T extends RequestSchema> = T['body'] extends ZodType<any>
  ? z.infer<T['body']>
  : any;

type InferQuery<T extends RequestSchema> = T['query'] extends ZodType<any>
  ? z.infer<T['query']>
  : any;

type TypedRequest<T extends RequestSchema> = Request<
  InferParams<T>,
  any,
  InferBody<T>,
  InferQuery<T>
>;

type TypedHandler<T extends RequestSchema> = (
  req: TypedRequest<T>,
  res: Response,
  next: NextFunction,
) => Promise<void>;

/**
 * createHandler — wraps a route handler with optional Zod schema validation.
 *
 * Usage with schema:
 *   router.post('/', createHandler({ body: createStudentSchema }, async (req, res) => { ... }));
 *
 * Usage without schema (passthrough):
 *   router.get('/', createHandler(async (req, res) => { ... }));
 */
export function createHandler<T extends RequestSchema>(
  schema: T,
  handler: TypedHandler<T>,
): RequestHandler;
export function createHandler(handler: (req: Request, res: Response, next: NextFunction) => Promise<void>): RequestHandler;
export function createHandler<T extends RequestSchema>(
  schemaOrHandler: T | ((req: Request, res: Response, next: NextFunction) => Promise<void>),
  handler?: TypedHandler<T>,
): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (typeof schemaOrHandler === 'function') {
        await schemaOrHandler(req, res, next);
        return;
      }

      const schema = schemaOrHandler;

      // Validate params
      if (schema.params) {
        const result = schema.params.safeParse(req.params);
        if (!result.success) {
          res.status(400).json({
            success: false,
            code: 'VALIDATION_ERROR',
            message: 'Invalid URL parameters',
            details: result.error.issues.map((e) => ({
              path: e.path.map(String).join('.'),
              message: e.message,
            })),
          });
          return;
        }
        req.params = result.data;
      }

      // Validate query
      if (schema.query) {
        const result = schema.query.safeParse(req.query);
        if (!result.success) {
          res.status(400).json({
            success: false,
            code: 'VALIDATION_ERROR',
            message: 'Invalid query parameters',
            details: result.error.issues.map((e) => ({
              path: e.path.map(String).join('.'),
              message: e.message,
            })),
          });
          return;
        }
        // Express 5: req.query is a read-only getter — override via defineProperty
        Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true });
      }

      // Validate body
      if (schema.body) {
        const result = schema.body.safeParse(req.body);
        if (!result.success) {
          res.status(400).json({
            success: false,
            code: 'VALIDATION_ERROR',
            message: 'Invalid request body',
            details: result.error.issues.map((e) => ({
              path: e.path.map(String).join('.'),
              message: e.message,
            })),
          });
          return;
        }
        req.body = result.data;
      }

      await handler!(req as TypedRequest<T>, res, next);
    } catch (error) {
      next(error);
    }
  };
}
