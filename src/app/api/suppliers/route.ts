import { and, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { users, products, orders, reviews } from "@/db/schema";
import { ok, wrap } from "@/lib/api";
import { num } from "@/lib/utils";
import { parsePositiveIntParam } from "@/lib/validators";

/** Public supplier directory with real catalogue and performance metrics. */
export const GET = wrap(async (req) => {
  const sp = req.nextUrl.searchParams;
  const q = sp.get("q")?.trim();
  const state = sp.get("state")?.trim();
  const verifiedOnly = sp.get("verified") !== "false";
  const id = parsePositiveIntParam(sp.get("id"));
  const categoryId = parsePositiveIntParam(sp.get("category"));

  const conditions = [eq(users.role, "manufacturer"), eq(users.suspended, false)];
  if (verifiedOnly) conditions.push(eq(users.verificationStatus, "verified"));
  if (q) {
    const like = `%${q}%`;
    conditions.push(sql`(${users.businessName} ILIKE ${like} OR ${users.name} ILIKE ${like} OR ${users.city} ILIKE ${like} OR ${users.bio} ILIKE ${like})`);
  }
  if (state) conditions.push(ilike(users.state, `%${state}%`));
  if (id) conditions.push(eq(users.id, id));

  const rows = await db
    .select()
    .from(users)
    .where(and(...conditions))
    .orderBy(desc(users.createdAt))
    .limit(100);

  const ids = rows.map((r) => r.id);
  const [productAgg, orderAgg, reviewAgg] = await Promise.all([
    ids.length
      ? db
          .select({
            id: products.sellerId,
            n: sql<number>`count(*)::int`,
            rating: sql<number>`coalesce(avg(${products.ratingAvg}::numeric),0)::float`,
            minPrice: sql<number>`coalesce(min(${products.price}::numeric),0)::float`,
          })
          .from(products)
          .where(and(inArray(products.sellerId, ids), eq(products.status, "approved")))
          .groupBy(products.sellerId)
      : Promise.resolve([]),
    ids.length
      ? db
          .select({
            id: orders.sellerId,
            n: sql<number>`count(*)::int`,
            delivered: sql<number>`count(*) filter (where ${orders.status} = 'delivered')::int`,
            revenue: sql<number>`coalesce(sum(${orders.total}),0)::float`,
          })
          .from(orders)
          .where(inArray(orders.sellerId, ids))
          .groupBy(orders.sellerId)
      : Promise.resolve([]),
    ids.length
      ? db
          .select({ id: reviews.sellerId, avg: sql<number>`coalesce(avg(${reviews.rating}),0)::float`, n: sql<number>`count(*)::int` })
          .from(reviews)
          .where(inArray(reviews.sellerId, ids))
          .groupBy(reviews.sellerId)
      : Promise.resolve([]),
  ]);

  let supplierProducts: Array<typeof products.$inferSelect> = [];
  if (id) {
    const pCond = [eq(products.sellerId, id), eq(products.status, "approved")];
    if (categoryId) pCond.push(eq(products.categoryId, categoryId));
    supplierProducts = await db
      .select()
      .from(products)
      .where(and(...pCond))
      .orderBy(desc(products.createdAt))
      .limit(24);
  }

  return ok({
    items: rows.map((u) => {
      const pa = productAgg.find((p) => p.id === u.id);
      const oa = orderAgg.find((o) => o.id === u.id);
      const ra = reviewAgg.find((r) => r.id === u.id);
      const totalOrders = Number(oa?.n ?? 0);
      const delivered = Number(oa?.delivered ?? 0);
      return {
        id: u.id,
        name: u.name,
        businessName: u.businessName,
        bio: u.bio,
        city: u.city,
        state: u.state,
        country: u.country,
        gstin: u.gstin,
        phone: u.phone,
        email: u.email,
        website: u.website,
        verificationStatus: u.verificationStatus,
        memberSince: u.createdAt,
        productCount: Number(pa?.n ?? 0),
        minPrice: num(pa?.minPrice ?? 0),
        avgProductRating: Math.round(num(pa?.rating ?? 0) * 100) / 100,
        rating: Math.round(num(ra?.avg ?? pa?.rating ?? 0) * 100) / 100,
        reviewCount: Number(ra?.n ?? 0),
        orderCount: totalOrders,
        deliveredCount: delivered,
        fulfilmentRate: totalOrders ? Math.round((delivered / totalOrders) * 100) : 0,
        revenue: num(oa?.revenue ?? 0),
      };
    }),
    products: supplierProducts.map((p) => ({
      ...p,
      price: num(p.price),
      ratingAvg: num(p.ratingAvg),
      gstRate: num(p.gstRate),
    })),
  });
});
