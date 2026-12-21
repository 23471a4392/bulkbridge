import { z } from "zod";
import {
  and,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  lte,
  gte,
  or,
  sql,
  asc,
} from "drizzle-orm";
import { db } from "@/db";
import { products, users, categories, priceTiers } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, wrap } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { num, round2, slugify } from "@/lib/utils";
import {
  isSafeHttpOrRelativeUrl,
  parseBoundedIntParam,
  parseFiniteNumberParam,
  parsePositiveIntParam,
} from "@/lib/validators";

function assertSafeProductImageUrl(url: string | undefined) {
  const trimmed = url?.trim();
  if (!trimmed) return;
  if (trimmed.startsWith("data:image/")) return;
  if (!isSafeHttpOrRelativeUrl(trimmed)) {
    throw new ApiError("Image URL must be an http(s) URL, relative path, or image data URL.", 422);
  }
}

const tierSchema = z.object({
  minQty: z.coerce.number().int().positive(),
  price: z.coerce.number().positive(),
});

const productSchema = z.object({
  name: z.string().min(3, "Product name must be at least 3 characters"),
  categoryId: z.coerce.number().int().positive("Select a category"),
  description: z.string().min(20, "Description must be at least 20 characters"),
  sku: z.string().min(3, "SKU is required").max(40),
  unit: z.string().min(1, "Unit is required"),
  moq: z.coerce.number().int().min(1, "MOQ must be at least 1"),
  price: z.coerce.number().positive("Wholesale price must be greater than zero"),
  mrp: z.coerce.number().positive().optional().nullable(),
  gstRate: z.coerce.number().min(0).max(40),
  stock: z.coerce.number().int().min(0, "Stock cannot be negative"),
  lowStockThreshold: z.coerce.number().int().min(0).optional(),
  imageUrl: z.string().optional().or(z.literal("")),
  tiers: z.array(tierSchema).max(6).optional(),
});

export const GET = wrap(async (req) => {
  const sp = req.nextUrl.searchParams;
  const me = await getCurrentUser();

  const q = sp.get("q")?.trim() ?? "";
  const categoryId = parsePositiveIntParam(sp.get("category"));
  const sellerId = parsePositiveIntParam(sp.get("seller"));
  const minPrice = parseFiniteNumberParam(sp.get("minPrice"));
  const maxPrice = parseFiniteNumberParam(sp.get("maxPrice"));
  const maxMoq = parsePositiveIntParam(sp.get("maxMoq"));
  const inStock = sp.get("inStock") === "true";
  const minRating = parseFiniteNumberParam(sp.get("minRating"));
  const status = sp.get("status");
  const scope = sp.get("scope") ?? "marketplace";
  const sort = sp.get("sort") ?? "newest";
  const page = parseBoundedIntParam(sp.get("page"), 1, 1, 1000);
  const limit = parseBoundedIntParam(sp.get("limit"), 12, 1, 48);

  const conditions = [];

  if (scope === "seller") {
    if (!me) throw new ApiError("Authentication required.", 401);
    if (me.role !== "manufacturer" && me.role !== "admin")
      throw new ApiError("Only manufacturers can list their own catalogue.", 403);
    if (me.role === "manufacturer") conditions.push(eq(products.sellerId, me.id));
    if (status) conditions.push(eq(products.status, status as never));
  } else if (scope === "admin") {
    if (!me || me.role !== "admin") throw new ApiError("Administrator access required.", 403);
    if (status) conditions.push(eq(products.status, status as never));
  } else {
    conditions.push(eq(products.status, "approved"));
    conditions.push(eq(users.suspended, false));
    conditions.push(eq(users.verificationStatus, "verified"));
  }

  if (q) {
    const like = `%${q}%`;
    conditions.push(
      or(
        ilike(products.name, like),
        ilike(products.description, like),
        ilike(products.sku, like),
        ilike(users.businessName, like)
      )!
    );
  }
  if (categoryId) conditions.push(eq(products.categoryId, categoryId));
  if (sellerId) conditions.push(eq(products.sellerId, sellerId));
  if (minPrice !== null && Number.isFinite(minPrice)) conditions.push(gte(sql`${products.price}::numeric`, minPrice));
  if (maxPrice !== null && Number.isFinite(maxPrice)) conditions.push(lte(sql`${products.price}::numeric`, maxPrice));
  if (maxMoq !== null && Number.isFinite(maxMoq)) conditions.push(lte(products.moq, maxMoq));
  if (inStock) conditions.push(gt(products.stock, 0));
  if (minRating !== null && Number.isFinite(minRating))
    conditions.push(gte(sql`${products.ratingAvg}::numeric`, minRating));

  const where = conditions.length ? and(...conditions) : undefined;

  const orderBy = (() => {
    switch (sort) {
      case "price_asc":
        return asc(sql`${products.price}::numeric`);
      case "price_desc":
        return desc(sql`${products.price}::numeric`);
      case "rating":
        return desc(sql`${products.ratingAvg}::numeric`);
      case "moq":
        return asc(products.moq);
      case "name":
        return asc(products.name);
      case "popular":
        return desc(products.unitsSold);
      default:
        return desc(products.createdAt);
    }
  })();

  const base = db
    .select({
      product: products,
      seller: {
        id: users.id,
        name: users.name,
        businessName: users.businessName,
        city: users.city,
        state: users.state,
        verificationStatus: users.verificationStatus,
        suspended: users.suspended,
      },
      category: { id: categories.id, name: categories.name, slug: categories.slug },
    })
    .from(products)
    .leftJoin(users, eq(products.sellerId, users.id))
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(where);

  const totalRows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(products)
    .leftJoin(users, eq(products.sellerId, users.id))
    .where(where);
  const total = Number(totalRows[0]?.n ?? 0);

  const rows = await base.orderBy(orderBy).limit(limit).offset((page - 1) * limit);

  const items = rows.map((r) => ({
    ...r.product,
    price: num(r.product.price),
    mrp: r.product.mrp ? num(r.product.mrp) : null,
    gstRate: num(r.product.gstRate),
    ratingAvg: num(r.product.ratingAvg),
    seller: r.seller,
    category: r.category,
  }));

  return ok({
    items,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    limit,
  });
});

export const POST = wrap(async (req) => {
  const me = await requireRole("manufacturer", "admin");
  if (me.role === "manufacturer" && me.verificationStatus !== "verified")
    throw new ApiError(
      "Your business is not verified yet. Approved manufacturers can publish products.",
      403
    );

  const body = await parseBody(req, productSchema);
  assertSafeProductImageUrl(body.imageUrl);
  if (body.mrp && body.mrp < body.price) {
    throw new ApiError("MRP cannot be lower than wholesale unit price.", 422);
  }
  const normalizedSku = body.sku.trim().toUpperCase();

  const dup = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.sku, normalizedSku), eq(products.sellerId, me.id)))
    .limit(1);
  if (dup.length) throw new ApiError(`SKU ${normalizedSku} already exists in your catalogue.`, 409);

  const cat = await db.select().from(categories).where(eq(categories.id, body.categoryId)).limit(1);
  if (!cat.length) throw new ApiError("Selected category does not exist.", 400);

  const created = await db
    .insert(products)
    .values({
      sellerId: me.id,
      categoryId: body.categoryId,
      name: body.name.trim(),
      slug: `${slugify(body.name)}-${Date.now().toString(36)}`,
      sku: body.sku.trim().toUpperCase(),
      description: body.description.trim(),
      imageUrl: body.imageUrl?.trim() || null,
      gallery: JSON.stringify(body.imageUrl?.trim() ? [body.imageUrl.trim()] : []),
      unit: body.unit.trim(),
      moq: body.moq,
      price: round2(body.price).toFixed(2),
      mrp: body.mrp ? round2(body.mrp).toFixed(2) : null,
      gstRate: round2(body.gstRate).toFixed(2),
      stock: body.stock,
      lowStockThreshold: body.lowStockThreshold ?? Math.max(10, Math.round(body.stock * 0.1)),
      status: me.role === "admin" ? "approved" : "pending",
    })
    .returning();

  const product = created[0];
  if (body.tiers?.length) {
    const uniqueTiers = Array.from(
      new Map(
        body.tiers
          .filter((t) => t.minQty >= body.moq)
          .map((t) => [t.minQty, t])
      ).values()
    );
    if (uniqueTiers.length) {
      await db.insert(priceTiers).values(
        uniqueTiers.map((t) => ({
          productId: product.id,
          minQty: t.minQty,
          price: round2(t.price).toFixed(2),
        }))
      );
    }
  }

  const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
  await Promise.all(
    admins.map((a) =>
      notify(a.id, {
        type: "product",
        title: "Product awaiting approval",
        message: `${me.businessName ?? me.name} submitted "${product.name}" for review.`,
        link: "/admin?tab=products",
      })
    )
  );

  return ok({ product }, 201);
});

export const PUT = wrap(async (req) => {
  const me = await requireRole("manufacturer", "admin");
  const body = await parseBody(req, productSchema.partial().extend({ id: z.coerce.number().int().positive() }));
  assertSafeProductImageUrl(body.imageUrl);
  const existing = await db.select().from(products).where(eq(products.id, body.id)).limit(1);
  const product = existing[0];
  if (!product) throw new ApiError("Product not found.", 404);
  if (me.role === "manufacturer" && product.sellerId !== me.id)
    throw new ApiError("You can only edit your own products.", 403);

  const effectiveWholesale = body.price ?? num(product.price);
  if (body.mrp && body.mrp < effectiveWholesale) {
    throw new ApiError("MRP cannot be lower than wholesale unit price.", 422);
  }

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (body.name !== undefined) patch.name = body.name.trim();
  if (body.categoryId !== undefined) patch.categoryId = body.categoryId;
  if (body.description !== undefined) patch.description = body.description.trim();
  if (body.sku !== undefined) patch.sku = body.sku.trim().toUpperCase();
  if (body.unit !== undefined) patch.unit = body.unit.trim();
  if (body.moq !== undefined) patch.moq = body.moq;
  if (body.price !== undefined) patch.price = round2(body.price).toFixed(2);
  if (body.mrp !== undefined) patch.mrp = body.mrp ? round2(body.mrp).toFixed(2) : null;
  if (body.gstRate !== undefined) patch.gstRate = round2(body.gstRate).toFixed(2);
  if (body.stock !== undefined) patch.stock = body.stock;
  if (body.lowStockThreshold !== undefined) patch.lowStockThreshold = body.lowStockThreshold;
  if (body.imageUrl !== undefined) patch.imageUrl = body.imageUrl?.trim() || null;
  if (body.name !== undefined) patch.slug = `${slugify(body.name)}-${product.id}`;

  const updated = await db.update(products).set(patch).where(eq(products.id, product.id)).returning();

  if (body.tiers) {
    const minMoq = body.moq ?? product.moq;
    const uniqueTiers = Array.from(
      new Map(
        body.tiers
          .filter((t) => t.minQty >= minMoq)
          .map((t) => [t.minQty, t])
      ).values()
    );
    await db.delete(priceTiers).where(eq(priceTiers.productId, product.id));
    if (uniqueTiers.length) {
      await db.insert(priceTiers).values(
        uniqueTiers.map((t) => ({
          productId: product.id,
          minQty: t.minQty,
          price: round2(t.price).toFixed(2),
        }))
      );
    }
  }

  return ok({ product: updated[0] });
});

export const DELETE = wrap(async (req) => {
  const me = await requireRole("manufacturer", "admin");
  const id = parsePositiveIntParam(req.nextUrl.searchParams.get("id"));
  if (!id) throw new ApiError("Product id is required.", 400);
  const existing = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!existing.length) throw new ApiError("Product not found.", 404);
  if (me.role === "manufacturer" && existing[0].sellerId !== me.id)
    throw new ApiError("You can only delete your own products.", 403);
  await db.delete(products).where(eq(products.id, id));
  return ok({ deleted: id });
});

/** Bulk archive helper used by the manufacturer catalogue screen. */
export const PATCH = wrap(async (req) => {
  const me = await requireRole("manufacturer", "admin");
  const schema = z.object({
    ids: z.array(z.coerce.number().int()).min(1),
    status: z.enum(["approved", "archived", "pending", "rejected"]),
  });
  const body = await parseBody(req, schema);
  const rows = await db.select().from(products).where(inArray(products.id, body.ids));
  const allowed = rows.filter((r) => me.role === "admin" || r.sellerId === me.id);
  if (!allowed.length) throw new ApiError("No matching products you can modify.", 403);
  await db
    .update(products)
    .set({ status: body.status, updatedAt: new Date() })
    .where(inArray(products.id, allowed.map((r) => r.id)));
  return ok({ updated: allowed.length, status: body.status });
});
