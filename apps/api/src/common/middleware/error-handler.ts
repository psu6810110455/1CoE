import type { NextFunction, Request, Response } from 'express';
import { fail } from '../utils/response.js';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json(fail('NOT_FOUND', 'Resource not found'));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof SyntaxError && 'status' in err && err.status === 400) {
    res.status(400).json(fail('INVALID_JSON', 'Malformed JSON request body'));
    return;
  }

  if (err instanceof Error && err.message === 'CORS_NOT_ALLOWED') {
    res.status(403).json(fail('CORS_FORBIDDEN', 'Origin not allowed'));
    return;
  }

  res.status(500).json(fail('INTERNAL_ERROR', 'Internal server error'));
}
