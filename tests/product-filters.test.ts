import test from "node:test";
import assert from "node:assert/strict";
import { parseProductListQuery } from "@/lib/product-filters";

test("parseProductListQuery applies defaults and trims search text", () => {
  const sp = new URLSearchParams({ q: "   stainless valve   " });
  assert.deepEqual(parseProductListQuery(sp), {
    q: "stainless valve",
    categoryId: null,
    sellerId: null,
    minPrice: null,
    maxPrice: null,
    maxMoq: null,
    inStock: false,
    minRating: null,
    status: null,
    scope: "marketplace",
    sort: "newest",
    page: 1,
    limit: 12,
  });
});

test("parseProductListQuery normalizes inverted price ranges and clamps bounds", () => {
  const sp = new URLSearchParams({
    minPrice: "1500",
    maxPrice: "250",
    minRating: "7.5",
    page: "-4",
    limit: "250",
    inStock: "true",
    category: "14",
    seller: "invalid",
    maxMoq: "50",
  });
  const parsed = parseProductListQuery(sp);
  assert.equal(parsed.minPrice, 250);
  assert.equal(parsed.maxPrice, 1500);
  assert.equal(parsed.minRating, 5);
  assert.equal(parsed.page, 1);
  assert.equal(parsed.limit, 48);
  assert.equal(parsed.inStock, true);
  assert.equal(parsed.categoryId, 14);
  assert.equal(parsed.sellerId, null);
  assert.equal(parsed.maxMoq, 50);
});

test("parseProductListQuery rejects invalid enum values and handles negative prices", () => {
  const sp = new URLSearchParams({
    minPrice: "-10",
    maxPrice: "-5",
    status: "hacked_enum",
    scope: "unknown",
    sort: "drop_table",
    q: "a".repeat(200),
  });
  const parsed = parseProductListQuery(sp);
  assert.equal(parsed.minPrice, 0);
  assert.equal(parsed.maxPrice, null);
  assert.equal(parsed.status, null);
  assert.equal(parsed.scope, "marketplace");
  assert.equal(parsed.sort, "newest");
  assert.equal(parsed.q.length, 120);

  const adminQuery = parseProductListQuery(
    new URLSearchParams({ scope: "admin", status: "pending", sort: "price_desc" })
  );
  assert.equal(adminQuery.scope, "admin");
  assert.equal(adminQuery.status, "pending");
  assert.equal(adminQuery.sort, "price_desc");
});
