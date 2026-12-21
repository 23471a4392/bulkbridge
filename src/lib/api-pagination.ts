import { parseBoundedIntParam, parsePositiveIntParam } from "@/lib/validators";

export type PaginationParams = {
  page: number;
  limit: number;
  offset: number;
};

export type PaginationMeta = {
  total: number;
  page: number;
  limit: number;
  pages: number;
};

/** Parses and strictly validates a positive integer route parameter. */
export function parseRecordId(raw: string | undefined | null): number | null {
  return parsePositiveIntParam(raw);
}

/** Parses bounded page, limit, and SQL offset from request search params. */
export function parsePagination(
  searchParams: Pick<URLSearchParams, "get">,
  defaults: { page?: number; limit?: number; maxLimit?: number } = {}
): PaginationParams {
  const defaultPage = defaults.page ?? 1;
  const maxLimit = defaults.maxLimit ?? 100;
  const defaultLimit = Math.min(maxLimit, defaults.limit ?? 20);
  const page = parseBoundedIntParam(searchParams.get("page"), defaultPage, 1, 10_000);
  const limit = parseBoundedIntParam(searchParams.get("limit"), defaultLimit, 1, maxLimit);
  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

/** Computes standardized pagination metadata for API list responses. */
export function paginationMeta(total: number, page: number, limit: number): PaginationMeta {
  const safeTotal = Number.isFinite(total) && total > 0 ? Math.trunc(total) : 0;
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 20;
  const safePage = Number.isInteger(page) && page > 0 ? page : 1;
  return {
    total: safeTotal,
    page: safePage,
    limit: safeLimit,
    pages: Math.max(1, Math.ceil(safeTotal / safeLimit)),
  };
}
