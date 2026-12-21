import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { wishlists, products, users } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, wrap } from "@/lib/api";
import { num } from "@/lib/utils";
import { parsePositiveIntParam } from "@/lib/validators";

export const GET = wrap(async (_req) => {
  const me = await requireRole("retailer", "wholesaler", "manufacturer", "admin");
  const rows = await db
    .select({ item: wishlists, product: products, seller: users })
    .from(wishlists)
    .innerJoin(products, eq(wishlists.productId, products.id))
    .leftJoin(users, eq(products.sellerId, users.id))
    .where(eq(wishlists.userId, me.id))
    .orderBy(desc(wishlists.createdAt));

  return ok({
    items: rows.map((r) => ({
      id: r.item.id,
      createdAt: r.item.createdAt,
      product: { ...r.product, price: num(r.product.price), ratingAvg: num(r.product.ratingAvg) },
      seller: r.seller ? { id: r.seller.id, businessName: r.seller.businessName, name: r.seller.name } : null,
    })),
  });
});

export const POST = wrap(async (req) => {
  const me = await requireRole("retailer", "wholesaler");
  const body = await parseBody(req, z.object({ productId: z.coerce.number().int().positive() }));
  const product = await db.select().from(products).where(eq(products.id, body.productId)).limit(1);
  if (!product.length) throw new ApiError("Product not found.", 404);
  if (product[0].status !== "approved") {
    throw new ApiError("Only approved catalog products can be saved to wishlist.", 400);
  }

  const existing = await db
    .select()
    .from(wishlists)
    .where(and(eq(wishlists.userId, me.id), eq(wishlists.productId, body.productId)))
    .limit(1);
  if (existing.length) return ok({ added: false, alreadyInWishlist: true });

  await db.insert(wishlists).values({ userId: me.id, productId: body.productId });
  return ok({ added: true }, 201);
});

export const DELETE = wrap(async (req) => {
  const me = await requireRole("retailer", "wholesaler");
  const productId = parsePositiveIntParam(req.nextUrl.searchParams.get("productId"));
  if (!productId) throw new ApiError("Valid productId is required.", 400);
  await db.delete(wishlists).where(and(eq(wishlists.userId, me.id), eq(wishlists.productId, productId)));
  return ok({ removed: productId });
});
