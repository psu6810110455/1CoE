import type { ApiErrorResponse, ApiSuccessResponse } from '../types/api.types.js';

export function ok<T>(data: T): ApiSuccessResponse<T> {
  return {
    success: true,
    data,
    timestamp: new Date().toISOString(),
  };
}

export function fail(code: string, message: string, details?: unknown): ApiErrorResponse {
  return {
    success: false,
    error: { code, message, details },
    timestamp: new Date().toISOString(),
  };
}
