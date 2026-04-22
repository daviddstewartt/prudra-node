/**
 * Shared API types used across all Prudra packages.
 */

/** Paginated response wrapper returned by all list endpoints. */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

/** RFC 9457 Problem Details shape returned by the Prudra API on errors. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
}
