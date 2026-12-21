import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { quotations, products, addresses, users } from "@/db/schema";
import { ApiError, ok, paramId, parseBody, requireUser, wrap } from "@/lib/api";
import { toPublicUser } from "@/lib/auth";
import { notify, parseThread, type ThreadMessage } from "@/lib/notify";
import { createOrder } from "@/lib/orders";
import { num, round2 } from "@/lib/utils";
import { canTransitionQuotation, isTerminalQuotationStatus } from "@/lib/workflows";

const schema = z.object({
  action: z.enum(["quote", "counter", "accept", "reject", "cancel"]),
  price: z.coerce.number().positive().optional(),
  message: z.string().max(2000).optional(),
  addressId: z.coerce.number().int().positive().optional(),
});

export const GET = wrap(async (_req, ctx) => {
  const id = await paramId(ctx);
  const me = await requireUser();
  const [q] = await db.select().from(quotations).where(eq(quotations.id, id)).limit(1);
  if (!q) throw new ApiError("Quotation not found.", 404);
  if (me.role !== "admin" && q.buyerId !== me.id && q.sellerId !== me.id)
    throw new ApiError("You do not have access to this quotation.", 403);
  const [buyer] = await db.select().from(users).where(eq(users.id, q.buyerId)).limit(1);
  const [seller] = await db.select().from(users).where(eq(users.id, q.sellerId)).limit(1);
  return ok({
    quotation: { ...q, targetPrice: q.targetPrice ? num(q.targetPrice) : null, quotedPrice: q.quotedPrice ? num(q.quotedPrice) : null, thread: parseThread(q.thread) },
    buyer: buyer ? toPublicUser(buyer) : null,
    seller: seller ? toPublicUser(seller) : null,
  });
});

export const PATCH = wrap(async (req, ctx) => {
  const id = await paramId(ctx);
  const me = await requireUser();
  const body = await parseBody(req, schema);

  const [q] = await db.select().from(quotations).where(eq(quotations.id, id)).limit(1);
  if (!q) throw new ApiError("Quotation not found.", 404);

  const isBuyer = q.buyerId === me.id;
  const isSeller = q.sellerId === me.id;
  if (!isBuyer && !isSeller && me.role !== "admin")
    throw new ApiError("You do not have access to this quotation.", 403);

  const thread = parseThread(q.thread);
  const push = (text: string, quote?: number | null) => {
    const entry: ThreadMessage = {
      from: me.businessName ?? me.name,
      role: me.role,
      text,
      at: new Date().toISOString(),
      quote: quote ?? null,
    };
    thread.push(entry);
  };

  let patch: Record<string, unknown> = { updatedAt: new Date() };
  let resultExtra: Record<string, unknown> = {};

  if (body.action === "quote") {
    if (!isSeller && me.role !== "admin") throw new ApiError("Only the supplier can submit a quote.", 403);
    if (!body.price) throw new ApiError("Enter your quoted unit price.", 422);
    if (isTerminalQuotationStatus(q.status) || (!canTransitionQuotation(q.status, "quoted") && q.status !== "quoted"))
      throw new ApiError(`This quotation is already ${q.status}.`, 409);
    push(
      `${body.message?.trim() || "Please find our best offer."} Quoted ₹${round2(body.price)} per unit for ${q.quantity} units.`,
      round2(body.price)
    );
    patch = { ...patch, quotedPrice: round2(body.price).toFixed(2), status: "quoted", thread: JSON.stringify(thread) };
  }

  if (body.action === "counter") {
    if (!isBuyer) throw new ApiError("Only the buyer can counter a quote.", 403);
    if (!body.price) throw new ApiError("Enter your counter price.", 422);
    if (!canTransitionQuotation(q.status, "countered") && q.status !== "countered")
      throw new ApiError(`Cannot counter a quotation in status "${q.status}".`, 409);
    push(`${body.message?.trim() || "Counter offer."} We propose ₹${round2(body.price)} per unit.`, round2(body.price));
    patch = { ...patch, targetPrice: round2(body.price).toFixed(2), status: "countered", thread: JSON.stringify(thread) };
  }

  if (body.action === "reject") {
    if (!isSeller && !isBuyer && me.role !== "admin") throw new ApiError("Not allowed.", 403);
    if (!canTransitionQuotation(q.status, "rejected"))
      throw new ApiError(`This quotation is already ${q.status}.`, 409);
    if (!body.message?.trim()) throw new ApiError("Give a reason for rejecting this quotation.", 422);
    push(`Rejected: ${body.message.trim()}`);
    patch = { ...patch, status: "rejected", thread: JSON.stringify(thread) };
  }

  if (body.action === "cancel") {
    if (!isBuyer) throw new ApiError("Only the buyer can cancel a request.", 403);
    if (!canTransitionQuotation(q.status, "cancelled"))
      throw new ApiError(`This quotation is already ${q.status} and cannot be cancelled.`, 409);
    push(body.message?.trim() || "Request withdrawn by buyer.");
    patch = { ...patch, status: "cancelled", thread: JSON.stringify(thread) };
  }

  if (body.action === "accept") {
    if (!isBuyer) throw new ApiError("Only the buyer can accept a quotation.", 403);
    if (q.status === "accepted") throw new ApiError("This quotation has already been converted into an order.", 409);
    if (!canTransitionQuotation(q.status, "accepted"))
      throw new ApiError(`This quotation is ${q.status} and cannot be accepted.`, 409);
    const price = q.quotedPrice ? num(q.quotedPrice) : q.targetPrice ? num(q.targetPrice) : 0;
    if (!price) throw new ApiError("The supplier has not quoted a price yet.", 409);
    if (!q.productId) throw new ApiError("This quotation is not linked to a catalogue product, so an order cannot be generated automatically.", 409);

    const [product] = await db.select().from(products).where(eq(products.id, q.productId)).limit(1);
    if (!product) throw new ApiError("The linked product no longer exists.", 404);
    if (product.status !== "approved") throw new ApiError("The linked product is not approved for sale.", 400);
    if (product.stock < q.quantity)
      throw new ApiError(`Supplier has only ${product.stock} ${product.unit} in stock for ${q.quantity} requested.`, 409);

    let addressRow;
    if (body.addressId) {
      const rows = await db.select().from(addresses).where(eq(addresses.id, body.addressId)).limit(1);
      addressRow = rows[0];
      if (!addressRow || addressRow.userId !== me.id) throw new ApiError("Address not found.", 404);
    } else {
      const rows = await db
        .select()
        .from(addresses)
        .where(eq(addresses.userId, me.id))
        .orderBy(desc(addresses.isDefault))
        .limit(1);
      addressRow = rows[0];
    }
    if (!addressRow) {
      // Fall back to the registered business address on the buyer profile.
      const [profile] = await db.select().from(users).where(eq(users.id, me.id)).limit(1);
      if (profile?.address && profile.city && profile.state) {
        addressRow = {
          name: profile.name,
          phone: profile.phone ?? "",
          line1: profile.address,
          line2: null,
          city: profile.city,
          state: profile.state,
          postalCode: profile.postalCode ?? "",
          country: profile.country ?? "India",
        } as typeof addressRow;
      }
    }
    if (!addressRow || !addressRow.postalCode)
      throw new ApiError("Add a shipping address in your account before accepting a quotation.", 400);

    const { order } = await createOrder({
      buyerId: me.id,
      sellerId: q.sellerId,
      quotationId: q.id,
      lines: [
        {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          imageUrl: product.imageUrl,
          unitPrice: price,
          quantity: q.quantity,
          gstRate: num(product.gstRate),
        },
      ],
      address: {
        name: addressRow.name,
        phone: addressRow.phone,
        line1: addressRow.line2 ? `${addressRow.line1}, ${addressRow.line2}` : addressRow.line1,
        city: addressRow.city,
        state: addressRow.state,
        postalCode: addressRow.postalCode,
        country: addressRow.country,
      },
      paymentMethod: "credit",
      paymentMode: "simulated",
      notes: `Generated from quotation ${q.quoteNumber} at ₹${price}/unit.`,
    });

    push(`Quotation accepted at ₹${price} per unit. Order ${order.orderNumber} generated.`);
    patch = { ...patch, status: "accepted", quotedPrice: price.toFixed(2), thread: JSON.stringify(thread) };
    resultExtra = { order: { id: order.id, orderNumber: order.orderNumber, total: num(order.total) } };
  }

  const [updated] = await db.update(quotations).set(patch).where(eq(quotations.id, id)).returning();

  const counterParty = isBuyer ? q.sellerId : q.buyerId;
  await notify(counterParty, {
    type: "quote",
    title: `${q.quoteNumber} ${body.action === "quote" ? "quoted" : body.action}`,
    message:
      body.message?.slice(0, 140) ||
      (body.price ? `Price updated to ₹${round2(body.price)} per unit.` : "Status updated."),
    link: "/dashboard/quotations",
  });

  return ok({
    quotation: {
      ...updated,
      targetPrice: updated.targetPrice ? num(updated.targetPrice) : null,
      quotedPrice: updated.quotedPrice ? num(updated.quotedPrice) : null,
      thread: parseThread(updated.thread),
    },
    ...resultExtra,
  });
});
