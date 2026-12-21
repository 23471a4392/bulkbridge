import { z } from "zod";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, users, categories, priceTiers, reviews } from "@/db/schema";
import { ApiError, ok, paramId, parseBody, requireRole, wrap } from "@/lib/api";
import { getCurrentUser, toPublicUser } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { num } from "@/lib/utils";

export const GET = wrap(async (_req, ctx) => {
  const id = await paramId(ctx);
  const rows = await db
    .select({ product: products, seller: users, category: categories })
    .from(products)
    .leftJoin(users, eq(products.sellerId, users.id))
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(products.id, id))
    .limit(1);

  const row = rows[0];
  if (!row?.product) throw new ApiError("Product not found.", 404);

  const me = await getCurrentUser();
  const isOwner = me?.id === row.product.sellerId;
  const isAdmin = me?.role === "admin";
  if ((row.product.status !== "approved" || row.seller?.suspended) && !isOwner && !isAdmin)
    throw new ApiError("This product is not available in the marketplace.", 404);

  const tiers = await db
    .select()
    .from(priceTiers)
    .where(eq(priceTiers.productId, id))
    .orderBy(priceTiers.minQty);

  const reviewRows = await db
    .select({
      review: reviews,
      author: users,
    })
    .from(reviews)
    .leftJoin(users, eq(reviews.userId, users.id))
    .where(eq(reviews.productId, id))
    .orderBy(desc(reviews.createdAt))
    .limit(20);

  let related: Array<typeof products.$inferSelect> = [];
  if (row.product.categoryId) {
    related = await db
      .select()
      .from(products)
      .where(
        and(
          eq(products.categoryId, row.product.categoryId),
          eq(products.status, "approved"),
          sql`${products.id} <> ${id}`
        )
      )
      .limit(6);
  }

  const sellerStats = await db
    .select({
      products: sql<number>`count(*)::int`,
      rating: sql<number>`coalesce(avg(${products.ratingAvg}::numeric),0)::float`,
    })
    .from(products)
    .where(and(eq(products.sellerId, row.product.sellerId), eq(products.status, "approved")));

  return ok({
    product: {
      ...row.product,
      price: num(row.product.price),
      mrp: row.product.mrp ? num(row.product.mrp) : null,
      gstRate: num(row.product.gstRate),
      ratingAvg: num(row.product.ratingAvg),
    },
    seller: row.seller
      ? {
          ...toPublicUser(row.seller),
          productCount: Number(sellerStats[0]?.products ?? 0),
          avgRating: Number(sellerStats[0]?.rating ?? 0),
        }
      : null,
    category: row.category,
    tiers: tiers.map((t) => ({ ...t, price: num(t.price) })),
    reviews: reviewRows.map((r) => ({
      ...r.review,
      author: r.author ? { name: r.author.name, businessName: r.author.businessName } : null,
    })),
    related: related.map((p) => ({
      ...p,
      price: num(p.price),
      mrp: p.mrp ? num(p.mrp) : null,
      gstRate: num(p.gstRate),
      ratingAvg: num(p.ratingAvg),
    })),
  });
});

const moderateSchema = z
  .object({
    status: z.enum(["approved", "rejected", "pending", "archived"]),
    moderationNote: z.string().trim().max(500).optional(),
  })
  .refine(
    (d) => d.status !== "rejected" || (Boolean(d.moderationNote) && d.moderationNote!.length >= 5),
    {
      message: "Rejection requires a moderation note of at least 5 characters",
      path: ["moderationNote"],
    }
  );

export const PATCH = wrap(async (req, ctx) => {
  const id = await paramId(ctx);
  const me = await requireRole("admin");
  const body = await parseBody(req, moderateSchema);

  const rows = await db.select().from(products).where(eq(products.id, id)).limit(1);
  const product = rows[0];
  if (!product) throw new ApiError("Product not found.", 404);

  const updated = await db
    .update(products)
    .set({ status: body.status, moderationNote: body.moderationNote || null, updatedAt: new Date() })
    .where(eq(products.id, id))
    .returning();

  await notify(product.sellerId, {
    type: "product",
    title: body.status === "approved" ? "Product approved" : `Product ${body.status}`,
    message:
      body.status === "approved"
        ? `"${product.name}" is now live in the BULKBRIDGE marketplace.`
        : `"${product.name}" was ${body.status}. ${body.moderationNote ?? ""}`.trim(),
    link: "/dashboard/products",
  });

  return ok({ product: updated[0], moderatedBy: me.email });
});

export const DELETE = wrap(async (_req, ctx) => {
  const id = await paramId(ctx);
  const me = await requireRole("manufacturer", "admin");
  const rows = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!rows.length) throw new ApiError("Product not found.", 404);
  if (me.role === "manufacturer" && rows[0].sellerId !== me.id)
    throw new ApiError("You can only delete your own products.", 403);
  await db.delete(products).where(eq(products.id, id));
  return ok({ deleted: id });
});
