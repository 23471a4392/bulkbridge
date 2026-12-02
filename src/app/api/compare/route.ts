import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { products, users, categories, priceTiers, reviews } from "@/db/schema";
import { ApiError, ok, wrap } from "@/lib/api";
import { num } from "@/lib/utils";

/** Side-by-side supplier and price comparison for up to 6 products. */
export const GET = wrap(async (req) => {
  const raw = req.nextUrl.searchParams.get("ids") ?? "";
  const ids = raw
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((v) => Number.isFinite(v) && v > 0)
    .slice(0, 6);

  if (ids.length < 2) throw new ApiError("Select at least two products to compare.", 400);

  const rows = await db
    .select({ product: products, seller: users, category: categories })
    .from(products)
    .leftJoin(users, eq(products.sellerId, users.id))
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(inArray(products.id, ids));

  const tiers = await db.select().from(priceTiers).where(inArray(priceTiers.productId, ids));
  const reviewAgg = await db
    .select({ id: reviews.productId, n: reviews.id })
    .from(reviews)
    .where(inArray(reviews.productId, ids));

  const items = rows.map((r) => ({
    id: r.product.id,
    name: r.product.name,
    sku: r.product.sku,
    imageUrl: r.product.imageUrl,
    unit: r.product.unit,
    moq: r.product.moq,
    price: num(r.product.price),
    gstRate: num(r.product.gstRate),
    stock: r.product.stock,
    rating: num(r.product.ratingAvg),
    ratingCount: r.product.ratingCount,
    unitsSold: r.product.unitsSold,
    sellerName: r.seller?.businessName ?? r.seller?.name ?? "—",
    sellerId: r.seller?.id ?? null,
    sellerCity: r.seller?.city ?? "—",
    sellerState: r.seller?.state ?? "—",
    verified: r.seller?.verificationStatus === "verified",
    categoryName: r.category?.name ?? "—",
    tiers: tiers
      .filter((t) => t.productId === r.product.id)
      .map((t) => ({ minQty: t.minQty, price: num(t.price) })),
    reviewSamples: reviewAgg.filter((x) => x.id === r.product.id).length,
  }));

  const cheapest = items.reduce((min, i) => (i.price < min.price ? i : min), items[0]);
  const bestRated = items.reduce((max, i) => (i.rating > max.rating ? i : max), items[0]);
  const lowestMoq = items.reduce((min, i) => (i.moq < min.moq ? i : min), items[0]);

  return ok({
    items,
    insights: {
      cheapest: { id: cheapest?.id, name: cheapest?.name, price: cheapest?.price },
      bestRated: { id: bestRated?.id, name: bestRated?.name, rating: bestRated?.rating },
      lowestMoq: { id: lowestMoq?.id, name: lowestMoq?.name, moq: lowestMoq?.moq },
      priceSpread: items.length
        ? { min: Math.min(...items.map((i) => i.price)), max: Math.max(...items.map((i) => i.price)) }
        : null,
    },
  });
});

export const POST = wrap(async (req) => {
  const body = (await req.json().catch(() => ({}))) as { ids?: number[] };
  if (!body.ids?.length) throw new ApiError("ids array is required.", 400);
  const rows = await db
    .select({ id: products.id })
    .from(products)
    .where(and(inArray(products.id, body.ids)));
  return ok({ matched: rows.map((r) => r.id) });
});
