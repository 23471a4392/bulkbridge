import { z } from "zod";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { reviews, products, users, orders, orderItems } from "@/db/schema";
import { ApiError, ok, parseBody, requireUser, wrap } from "@/lib/api";
import { notify } from "@/lib/notify";
import { num } from "@/lib/utils";
import { parsePositiveIntParam } from "@/lib/validators";

const schema = z.object({
  productId: z.coerce.number().int().positive(),
  rating: z.coerce.number().int().min(1, "Rating must be between 1 and 5").max(5),
  title: z.string().min(3, "Add a short headline").max(120),
  comment: z.string().min(10, "Review must be at least 10 characters").max(1200),
});

async function recalcProductRating(productId: number) {
  const agg = await db
    .select({ avg: sql<number>`coalesce(avg(${reviews.rating}),0)::float`, n: sql<number>`count(*)::int` })
    .from(reviews)
    .where(eq(reviews.productId, productId));
  await db
    .update(products)
    .set({ ratingAvg: (Math.round(agg[0].avg * 100) / 100).toFixed(2), ratingCount: Number(agg[0].n) })
    .where(eq(products.id, productId));
}

export const GET = wrap(async (req) => {
  const productId = parsePositiveIntParam(req.nextUrl.searchParams.get("productId"));
  const mine = req.nextUrl.searchParams.get("mine") === "true";
  const me = await requireUser();

  if (mine) {
    const rows = await db
      .select({ review: reviews, product: products })
      .from(reviews)
      .leftJoin(products, eq(reviews.productId, products.id))
      .where(eq(reviews.userId, me.id))
      .orderBy(desc(reviews.createdAt));
    return ok({ items: rows.map((r) => ({ ...r.review, product: r.product })) });
  }

  if (!productId) throw new ApiError("productId is required.", 400);
  const rows = await db
    .select({ review: reviews, author: users })
    .from(reviews)
    .leftJoin(users, eq(reviews.userId, users.id))
    .where(eq(reviews.productId, productId))
    .orderBy(desc(reviews.createdAt));

  return ok({
    items: rows.map((r) => ({
      ...r.review,
      author: r.author ? { name: r.author.name, businessName: r.author.businessName, role: r.author.role } : null,
    })),
  });
});

export const POST = wrap(async (req) => {
  const me = await requireUser();
  if (me.role === "admin") throw new ApiError("Administrators cannot publish supplier reviews.", 403);
  const body = await parseBody(req, schema);

  const productRows = await db.select().from(products).where(eq(products.id, body.productId)).limit(1);
  const product = productRows[0];
  if (!product) throw new ApiError("Product not found.", 404);
  if (product.sellerId === me.id) throw new ApiError("You cannot review your own product.", 400);

  const purchased = await db
    .select({ id: orders.id })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(
      and(
        eq(orders.buyerId, me.id),
        eq(orderItems.productId, body.productId),
        eq(orders.status, "delivered")
      )
    )
    .limit(1);
  if (!purchased.length)
    throw new ApiError("You can only review products from delivered orders.", 403);

  const existing = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.productId, body.productId), eq(reviews.userId, me.id)))
    .limit(1);

  if (existing.length) {
    const updated = await db
      .update(reviews)
      .set({ rating: body.rating, title: body.title, comment: body.comment })
      .where(eq(reviews.id, existing[0].id))
      .returning();
    await recalcProductRating(body.productId);
    return ok({ review: updated[0], updatedExisting: true });
  }

  const created = await db
    .insert(reviews)
    .values({
      productId: body.productId,
      userId: me.id,
      sellerId: product.sellerId,
      rating: body.rating,
      title: body.title,
      comment: body.comment,
    })
    .returning();

  await recalcProductRating(body.productId);
  await notify(product.sellerId, {
    type: "review",
    title: `New ${body.rating}-star review`,
    message: `${me.businessName ?? me.name} reviewed "${product.name}".`,
    link: "/dashboard/analytics",
  });

  return ok({ review: created[0] }, 201);
});

export const DELETE = wrap(async (req) => {
  const me = await requireUser();
  const id = parsePositiveIntParam(req.nextUrl.searchParams.get("id"));
  if (!id) throw new ApiError("Review id is required.", 400);
  const rows = await db.select().from(reviews).where(eq(reviews.id, id)).limit(1);
  if (!rows.length) throw new ApiError("Review not found.", 404);
  if (rows[0].userId !== me.id && me.role !== "admin")
    throw new ApiError("You can only delete your own review.", 403);
  await db.delete(reviews).where(eq(reviews.id, id));
  await recalcProductRating(rows[0].productId);
  return ok({ deleted: id, ratingAvg: num(rows[0].rating) });
});
