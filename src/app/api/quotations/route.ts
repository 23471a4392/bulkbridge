import { z } from "zod";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { quotations, products, users } from "@/db/schema";
import { ApiError, ok, parseBody, requireUser, wrap } from "@/lib/api";
import { notify, parseThread } from "@/lib/notify";
import { num, round2 } from "@/lib/utils";

const QUOTATION_STATUSES = [
  "requested",
  "quoted",
  "countered",
  "accepted",
  "rejected",
  "cancelled",
] as const;

const schema = z.object({
  sellerId: z.coerce.number().int().positive(),
  productId: z.coerce.number().int().positive().optional(),
  productName: z.string().trim().max(160).optional(),
  quantity: z.coerce.number().int().positive("Quantity must be greater than zero"),
  targetPrice: z.coerce.number().positive("Enter your target unit price").optional(),
  message: z.string().trim().min(10, "Add at least 10 characters of context").max(2000),
  validityDays: z.coerce.number().int().min(1).max(120).optional(),
});

function decorate(q: typeof quotations.$inferSelect) {
  return {
    ...q,
    targetPrice: q.targetPrice ? num(q.targetPrice) : null,
    quotedPrice: q.quotedPrice ? num(q.quotedPrice) : null,
    thread: parseThread(q.thread),
  };
}

export const GET = wrap(async (req) => {
  const me = await requireUser();
  const scope = req.nextUrl.searchParams.get("scope") ?? "all";
  if (scope !== "all" && scope !== "buy") {
    throw new ApiError("Invalid quotation scope.", 400);
  }
  const statusParam = req.nextUrl.searchParams.get("status")?.trim();

  const conditions = [];
  if (me.role === "manufacturer") conditions.push(eq(quotations.sellerId, me.id));
  else if (me.role === "admin") {
    if (scope === "buy") conditions.push(eq(quotations.buyerId, me.id));
  } else conditions.push(eq(quotations.buyerId, me.id));
  if (statusParam && statusParam !== "all") {
    if (!QUOTATION_STATUSES.includes(statusParam as (typeof QUOTATION_STATUSES)[number])) {
      throw new ApiError("Invalid quotation status filter.", 400);
    }
    conditions.push(eq(quotations.status, statusParam as (typeof QUOTATION_STATUSES)[number]));
  }

  const rows = await db
    .select()
    .from(quotations)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(quotations.updatedAt))
    .limit(200);

  const sellerIds = Array.from(new Set(rows.map((r) => r.sellerId)));
  const buyerIds = Array.from(new Set(rows.map((r) => r.buyerId)));
  const sellerRows = sellerIds.length ? await db.select().from(users).where(inArray(users.id, sellerIds)) : [];
  const buyerRows = buyerIds.length ? await db.select().from(users).where(inArray(users.id, buyerIds)) : [];

  return ok({
    items: rows.map((q) => ({
      ...decorate(q),
      seller: sellerRows.find((s) => s.id === q.sellerId)
        ? { id: q.sellerId, name: sellerRows.find((s) => s.id === q.sellerId)!.name, businessName: sellerRows.find((s) => s.id === q.sellerId)!.businessName }
        : null,
      buyer: buyerRows.find((b) => b.id === q.buyerId)
        ? { id: q.buyerId, name: buyerRows.find((b) => b.id === q.buyerId)!.name, businessName: buyerRows.find((b) => b.id === q.buyerId)!.businessName, city: buyerRows.find((b) => b.id === q.buyerId)!.city }
        : null,
      totalValue: q.quotedPrice ? round2(num(q.quotedPrice) * q.quantity) : null,
    })),
  });
});

export const POST = wrap(async (req) => {
  const me = await requireUser();
  if (me.role === "manufacturer" || me.role === "admin")
    throw new ApiError("Only wholesalers and retailers can request quotations.", 403);
  const body = await parseBody(req, schema);

  const [seller] = await db.select().from(users).where(eq(users.id, body.sellerId)).limit(1);
  if (!seller || seller.role !== "manufacturer") throw new ApiError("Supplier not found.", 404);
  if (seller.suspended) throw new ApiError("This supplier is suspended.", 400);
  if (seller.id === me.id) throw new ApiError("You cannot request a quote from yourself.", 400);

  let productName = body.productName || null;
  if (body.productId) {
    const [product] = await db.select().from(products).where(eq(products.id, body.productId)).limit(1);
    if (!product) throw new ApiError("Product not found.", 404);
    if (product.status !== "approved") throw new ApiError("Quotations can only be requested for approved products.", 400);
    if (product.sellerId !== seller.id) throw new ApiError("This product does not belong to the selected supplier.", 400);
    if (body.quantity < product.moq)
      throw new ApiError(`Requested quantity is below the supplier MOQ of ${product.moq} ${product.unit}.`, 400);
    productName = product.name;
  }
  if (!productName) throw new ApiError("Select a product or describe what you need.", 422);

  const seq = await db.select({ n: sql<number>`coalesce(max(${quotations.id}), 0)::int` }).from(quotations);
  const quoteNumber = `QT-${new Date().getFullYear()}-${String(Number(seq[0]?.n ?? 0) + 1).padStart(4, "0")}`;

  const created = await db
    .insert(quotations)
    .values({
      quoteNumber,
      buyerId: me.id,
      sellerId: seller.id,
      productId: body.productId ?? null,
      productName,
      quantity: body.quantity,
      targetPrice: body.targetPrice ? round2(body.targetPrice).toFixed(2) : null,
      validityDays: body.validityDays ?? 15,
      message: body.message,
      status: "requested",
      thread: JSON.stringify([
        {
          from: me.businessName ?? me.name,
          role: me.role,
          text: `${body.message}${body.targetPrice ? ` Target price: ₹${body.targetPrice} per unit.` : ""}`,
          at: new Date().toISOString(),
          quote: body.targetPrice ?? null,
        },
      ]),
    })
    .returning();

  await notify(seller.id, {
    type: "quote",
    title: `Quotation request ${quoteNumber}`,
    message: `${me.businessName ?? me.name} needs ${body.quantity} units of ${productName}.`,
    link: "/dashboard/quotations",
  });

  return ok({ quotation: decorate(created[0]) }, 201);
});
