import type { Paginated, PaginationMeta } from "@/types/pagination";

export const DEFAULT_PAGE_LIMIT = 10;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isPaginationMeta(
  value: unknown,
): value is PaginationMeta {
  return (
    isRecord(value) &&
    typeof value.total === "number" &&
    typeof value.totalPages === "number" &&
    typeof value.currentPage === "number" &&
    typeof value.limit === "number"
  );
}

// Query params for a paginated list request.
export function pageParams(
  page: number,
  limit: number = DEFAULT_PAGE_LIMIT,
): URLSearchParams {
  return new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
}

// Falls back to a single page built from the returned rows when a payload has
// no pagination metadata (for example an older API version).
export function toPaginated<T>(data: T[], pagination: unknown): Paginated<T> {
  if (isPaginationMeta(pagination)) {
    return { items: data, pagination };
  }

  return {
    items: data,
    pagination: {
      total: data.length,
      totalPages: data.length > 0 ? 1 : 0,
      currentPage: 1,
      limit: data.length > 0 ? data.length : DEFAULT_PAGE_LIMIT,
    },
  };
}
