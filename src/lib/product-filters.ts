import {
  parseBoundedIntParam,
  parseFiniteNumberParam,
  parsePositiveIntParam,
} from "@/lib/validators";

export const PRODUCT_SORT_OPTIONS = [
  "newest",
  "price_asc",
  "price_desc",
  "rating",
  "moq",
  "name",
  "popular",
] as const;

export type ProductSort = (typeof PRODUCT_SORT_OPTIONS)[number];

export const PRODUCT_STATUS_OPTIONS = [
  "pending",
  "approved",
  "rejected",
  "archived",
] as const;

export type ProductStatus = (typeof PRODUCT_STATUS_OPTIONS)[number];

export const PRODUCT_SCOPE_OPTIONS = [
  "marketplace",
  "seller",
  "admin",
] as const;

export type ProductScope = (typeof PRODUCT_SCOPE_OPTIONS)[number];

export interface ParsedProductQuery {
  q: string;
  categoryId: number | null;
  sellerId: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  maxMoq: number | null;
  inStock: boolean;
  minRating: number | null;
  status: ProductStatus | null;
  scope: ProductScope;
  sort: ProductSort;
  page: number;
  limit: number;
}

function isProductSort(value: string): value is ProductSort {
  return (PRODUCT_SORT_OPTIONS as readonly string[]).includes(value);
}

function isProductStatus(value: string): value is ProductStatus {
  return (PRODUCT_STATUS_OPTIONS as readonly string[]).includes(value);
}

function isProductScope(value: string): value is ProductScope {
  return (PRODUCT_SCOPE_OPTIONS as readonly string[]).includes(value);
}

/**
 * Parses and normalizes catalogue search query parameters into safe, bounded filter values.
 */
export function parseProductListQuery(sp: URLSearchParams): ParsedProductQuery {
  const q = (sp.get("q")?.trim() ?? "").slice(0, 120);
  const categoryId = parsePositiveIntParam(sp.get("category"));
  const sellerId = parsePositiveIntParam(sp.get("seller"));

  let minPrice = parseFiniteNumberParam(sp.get("minPrice"));
  let maxPrice = parseFiniteNumberParam(sp.get("maxPrice"));
  if (minPrice !== null && minPrice < 0) minPrice = 0;
  if (maxPrice !== null && maxPrice < 0) maxPrice = null;
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  const maxMoq = parsePositiveIntParam(sp.get("maxMoq"));
  const inStock = sp.get("inStock") === "true";

  const rawRating = parseFiniteNumberParam(sp.get("minRating"));
  const minRating =
    rawRating !== null ? Math.min(5, Math.max(0, rawRating)) : null;

  const rawStatus = sp.get("status")?.trim() ?? "";
  const status = rawStatus && isProductStatus(rawStatus) ? rawStatus : null;

  const rawScope = sp.get("scope")?.trim() ?? "marketplace";
  const scope: ProductScope = isProductScope(rawScope) ? rawScope : "marketplace";

  const rawSort = sp.get("sort")?.trim() ?? "newest";
  const sort: ProductSort = isProductSort(rawSort) ? rawSort : "newest";

  const page = parseBoundedIntParam(sp.get("page"), 1, 1, 1000);
  const limit = parseBoundedIntParam(sp.get("limit"), 12, 1, 48);

  return {
    q,
    categoryId,
    sellerId,
    minPrice,
    maxPrice,
    maxMoq,
    inStock,
    minRating,
    status,
    scope,
    sort,
    page,
    limit,
  };
}
