/**
 * API response and error shapes aligned with backend.
 * Success: { data: T } or { data: T[], meta: { page, limit, total } }
 * Error: { error: { code, message, details? } }
 */

export interface ApiResponse<T> {
  data: T;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ErrorDetail {
  property?: string;
  message: string;
  constraints?: Record<string, string>;
}

export interface ApiError {
  message: string;
  statusCode: number;
  code?: string;
  errors?: ErrorDetail[];
}

export function normalizeApiError(err: unknown): ApiError {
  // Already normalized: apiClient's interceptor rejects with an ApiError, and
  // callers normalize again (getApiError). Without this, the second pass
  // dropped the server's message and left a generic "An error occurred".
  if (
    err &&
    typeof err === "object" &&
    "statusCode" in err &&
    typeof (err as ApiError).message === "string"
  ) {
    return err as ApiError;
  }
  if (err && typeof err === "object" && "response" in err) {
    const ax = err as {
      response?: {
        data?: {
          error?: { code?: string; message?: string; details?: ErrorDetail[] };
        };
        status?: number;
      };
    };
    const status = ax.response?.status ?? 500;
    const body = ax.response?.data?.error;
    return {
      message: body?.message ?? "An error occurred",
      statusCode: status,
      code: body?.code,
      errors: body?.details,
    };
  }
  if (err instanceof Error) {
    return { message: err.message, statusCode: 500 };
  }
  return { message: "An error occurred", statusCode: 500 };
}
