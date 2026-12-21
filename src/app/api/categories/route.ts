import { z } from "zod";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, products } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, wrap } from "@/lib/api";
import { slugify } from "@/lib/utils";
import { parsePositiveIntParam } from "@/lib/validators";

const schema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters").max(80),
  slug: z.string().trim().max(80).optional(),
  description: z.string().trim().max(400).optional(),
  icon: z.string().trim().max(40).optional(),
});

export const GET = wrap(async () => {
  const rows = await db
    .select({
      category: categories,
      productCount: sql<number>`count(${products.id})::int`,
    })
    .from(categories)
    .leftJoin(products, eq(products.categoryId, categories.id))
    .groupBy(categories.id)
    .orderBy(asc(categories.name));

  return ok({
    items: rows.map((r) => ({ ...r.category, productCount: Number(r.productCount) })),
  });
});

export const POST = wrap(async (req) => {
  await requireRole("admin");
  const body = await parseBody(req, schema);
  const slug = slugify(body.slug || body.name);
  if (!slug) throw new ApiError("Category slug cannot be empty.", 422);
  const dup = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  if (dup.length) throw new ApiError("A category with this name already exists.", 409);

  const created = await db
    .insert(categories)
    .values({
      name: body.name,
      slug,
      description: body.description || null,
      icon: body.icon || "Package",
    })
    .returning();
  return ok({ category: created[0] }, 201);
});

export const PUT = wrap(async (req) => {
  await requireRole("admin");
  const body = await parseBody(req, schema.extend({ id: z.coerce.number().int().positive() }));
  const rows = await db.select().from(categories).where(eq(categories.id, body.id)).limit(1);
  if (!rows.length) throw new ApiError("Category not found.", 404);
  const slug = slugify(body.slug || body.name);
  if (!slug) throw new ApiError("Category slug cannot be empty.", 422);
  const conflict = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.slug, slug), ne(categories.id, body.id)))
    .limit(1);
  if (conflict.length) throw new ApiError("Another category already uses this slug.", 409);

  const updated = await db
    .update(categories)
    .set({
      name: body.name,
      slug,
      description: body.description || null,
      icon: body.icon || rows[0].icon,
    })
    .where(eq(categories.id, body.id))
    .returning();
  return ok({ category: updated[0] });
});

export const DELETE = wrap(async (req) => {
  await requireRole("admin");
  const id = parsePositiveIntParam(req.nextUrl.searchParams.get("id"));
  if (!id) throw new ApiError("Valid category id is required.", 400);
  const rows = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  if (!rows.length) throw new ApiError("Category not found.", 404);
  const refs = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(products)
    .where(eq(products.categoryId, id));
  if (Number(refs[0]?.count ?? 0) > 0) {
    throw new ApiError("Cannot delete a category that still has assigned products.", 409);
  }
  await db.delete(categories).where(eq(categories.id, id));
  return ok({ deleted: id });
});


