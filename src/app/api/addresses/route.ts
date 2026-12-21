import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { addresses } from "@/db/schema";
import { ApiError, ok, parseBody, requireUser, wrap } from "@/lib/api";
import { parsePositiveIntParam } from "@/lib/validators";

const schema = z.object({
  label: z.string().trim().min(2, "Label is required").max(40),
  name: z.string().trim().min(2, "Recipient name is required").max(80),
  phone: z.string().trim().min(6, "Phone number is required").max(20),
  line1: z.string().trim().min(4, "Address line 1 is required").max(200),
  line2: z.string().trim().max(200).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.string().trim().min(2, "State is required").max(80),
  postalCode: z.string().trim().regex(/^[0-9]{5,10}$/, "Enter a valid postal code"),
  country: z.string().trim().min(2).max(60).optional(),
  isDefault: z.boolean().optional(),
});

export const GET = wrap(async () => {
  const me = await requireUser();
  const rows = await db
    .select()
    .from(addresses)
    .where(eq(addresses.userId, me.id))
    .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
  return ok({ items: rows });
});

export const POST = wrap(async (req) => {
  const me = await requireUser();
  const body = await parseBody(req, schema);
  const existing = await db.select().from(addresses).where(eq(addresses.userId, me.id));
  const isDefault = body.isDefault || existing.length === 0;

  if (isDefault) {
    await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, me.id));
  }
  const created = await db
    .insert(addresses)
    .values({
      userId: me.id,
      label: body.label,
      name: body.name,
      phone: body.phone,
      line1: body.line1,
      line2: body.line2 || null,
      city: body.city,
      state: body.state,
      postalCode: body.postalCode,
      country: body.country || "India",
      isDefault,
    })
    .returning();
  return ok({ address: created[0] }, 201);
});

export const PUT = wrap(async (req) => {
  const me = await requireUser();
  const body = await parseBody(req, schema.extend({ id: z.coerce.number().int().positive() }));
  const rows = await db
    .select()
    .from(addresses)
    .where(eq(addresses.id, body.id))
    .limit(1);
  if (!rows.length) throw new ApiError("Address not found.", 404);
  if (rows[0].userId !== me.id && me.role !== "admin")
    throw new ApiError("You can only edit your own addresses.", 403);

  if (body.isDefault) {
    await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, rows[0].userId));
  }
  const updated = await db
    .update(addresses)
    .set({
      label: body.label,
      name: body.name,
      phone: body.phone,
      line1: body.line1,
      line2: body.line2 || null,
      city: body.city,
      state: body.state,
      postalCode: body.postalCode,
      country: body.country || rows[0].country,
      isDefault: body.isDefault ?? rows[0].isDefault,
    })
    .where(eq(addresses.id, body.id))
    .returning();
  return ok({ address: updated[0] });
});

export const DELETE = wrap(async (req) => {
  const me = await requireUser();
  const id = parsePositiveIntParam(req.nextUrl.searchParams.get("id"));
  if (!id) throw new ApiError("Valid address id is required.", 400);
  const rows = await db.select().from(addresses).where(eq(addresses.id, id)).limit(1);
  if (!rows.length) throw new ApiError("Address not found.", 404);
  if (rows[0].userId !== me.id && me.role !== "admin")
    throw new ApiError("You can only delete your own addresses.", 403);
  await db.delete(addresses).where(eq(addresses.id, id));
  if (rows[0].isDefault) {
    const [next] = await db
      .select({ id: addresses.id })
      .from(addresses)
      .where(eq(addresses.userId, rows[0].userId))
      .orderBy(desc(addresses.createdAt))
      .limit(1);
    if (next) {
      await db.update(addresses).set({ isDefault: true }).where(eq(addresses.id, next.id));
    }
  }
  return ok({ deleted: id });
});
