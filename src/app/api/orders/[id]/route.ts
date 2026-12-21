import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, orderItems, users, payments, shipments, products } from "@/db/schema";
import { ApiError, ok, paramId, parseBody, requireUser, wrap } from "@/lib/api";
import { notify, parseTimeline, pushTimeline } from "@/lib/notify";
import { restoreStock } from "@/lib/orders";
import { num } from "@/lib/utils";
import { canTransitionOrder, isTerminalOrderStatus } from "@/lib/workflows";

function parseShipmentEvents(raw: string | null): Array<{ at: string; label: string }> {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const SELLER_ACTIONS = ["accepted", "rejected", "processing", "shipped", "delivered", "cancelled"];
const BUYER_ACTIONS = ["cancelled"];

const patchSchema = z.object({
  status: z.enum([
    "pending",
    "accepted",
    "rejected",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
  ]),
  reason: z.string().max(400).optional(),
  carrier: z.string().max(80).optional(),
  trackingNumber: z.string().max(80).optional(),
  expectedDelivery: z.string().optional(),
  note: z.string().max(400).optional(),
});

export const GET = wrap(async (_req, ctx) => {
  const id = await paramId(ctx);
  const me = await requireUser();

  const rows = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  const order = rows[0];
  if (!order) throw new ApiError("Order not found.", 404);
  if (me.role !== "admin" && order.buyerId !== me.id && order.sellerId !== me.id)
    throw new ApiError("You do not have access to this order.", 403);

  const [items, buyer, seller, paymentRows, shipmentRows] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)),
    db.select().from(users).where(eq(users.id, order.buyerId)).limit(1),
    db.select().from(users).where(eq(users.id, order.sellerId)).limit(1),
    db.select().from(payments).where(eq(payments.orderId, id)).orderBy(desc(payments.createdAt)),
    db.select().from(shipments).where(eq(shipments.orderId, id)).orderBy(desc(shipments.createdAt)),
  ]);

  const side = me.role === "admin" ? "admin" : order.buyerId === me.id ? "buyer" : "seller";

  return ok({
    order: {
      ...order,
      subtotal: num(order.subtotal),
      gstAmount: num(order.gstAmount),
      shippingCost: num(order.shippingCost),
      discount: num(order.discount),
      total: num(order.total),
      timeline: parseTimeline(order.timeline),
    },
    side,
    items: items.map((i) => ({
      ...i,
      unitPrice: num(i.unitPrice),
      lineTotal: num(i.lineTotal),
      gstRate: num(i.gstRate),
    })),
    buyer: buyer[0]
      ? {
          id: buyer[0].id,
          name: buyer[0].name,
          businessName: buyer[0].businessName,
          email: buyer[0].email,
          phone: buyer[0].phone,
          gstin: buyer[0].gstin,
          address: buyer[0].address,
          city: buyer[0].city,
          state: buyer[0].state,
          postalCode: buyer[0].postalCode,
        }
      : null,
    seller: seller[0]
      ? {
          id: seller[0].id,
          name: seller[0].name,
          businessName: seller[0].businessName,
          email: seller[0].email,
          phone: seller[0].phone,
          gstin: seller[0].gstin,
          address: seller[0].address,
          city: seller[0].city,
          state: seller[0].state,
          postalCode: seller[0].postalCode,
        }
      : null,
    payments: paymentRows.map((p) => ({ ...p, amount: num(p.amount) })),
    shipments: shipmentRows.map((s) => ({
      ...s,
      weightKg: s.weightKg ? num(s.weightKg) : null,
      events: parseShipmentEvents(s.events),
    })),
  });
});

export const PATCH = wrap(async (req, ctx) => {
  const id = await paramId(ctx);
  const me = await requireUser();
  const body = await parseBody(req, patchSchema);

  const rows = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
  const order = rows[0];
  if (!order) throw new ApiError("Order not found.", 404);

  const isBuyer = order.buyerId === me.id;
  const isSeller = order.sellerId === me.id;
  const isAdmin = me.role === "admin";
  if (!isBuyer && !isSeller && !isAdmin)
    throw new ApiError("You do not have access to this order.", 403);

  if (isBuyer && !isAdmin && !BUYER_ACTIONS.includes(body.status))
    throw new ApiError("Buyers can only cancel an order.", 403);
  if (isSeller && !isAdmin && !isBuyer && !SELLER_ACTIONS.includes(body.status))
    throw new ApiError("Suppliers cannot set this order status.", 403);

  if (isTerminalOrderStatus(order.status) && !isAdmin)
    throw new ApiError(`This order is already ${order.status} and can no longer be changed.`, 409);
  if (!canTransitionOrder(order.status, body.status, isAdmin))
    throw new ApiError(`Cannot change order status from "${order.status}" to "${body.status}".`, 409);

  if (body.status === "rejected" && !body.reason?.trim())
    throw new ApiError("A rejection reason is required.", 400);
  if (body.status === "shipped" && (!body.carrier?.trim() || !body.trackingNumber?.trim()))
    throw new ApiError("Carrier and tracking number are required to mark an order shipped.", 400);
  if (body.status === "accepted" && order.paymentStatus === "unpaid" && order.paymentMethod === "upi") {
    // allowed — COD/credit style flows keep payment pending until paid
  }

  const timeline = pushTimeline(order.timeline, {
    status: body.status,
    label:
      body.status === "rejected"
        ? `Order rejected — ${body.reason}`
        : body.status === "shipped"
          ? `Shipped via ${body.carrier} (${body.trackingNumber})`
          : `Order ${body.status}`,
    by: isAdmin ? "Administrator" : isSeller ? "Supplier" : "Buyer",
    note: body.note,
  });

  const patch: Record<string, unknown> = { status: body.status, timeline: JSON.stringify(timeline), updatedAt: new Date() };
  if (body.status === "rejected") patch.rejectionReason = body.reason ?? null;
  if (body.status === "shipped") {
    patch.carrier = body.carrier;
    patch.trackingNumber = body.trackingNumber;
    patch.expectedDelivery = body.expectedDelivery ? new Date(body.expectedDelivery) : new Date(Date.now() + 5 * 86400000);
  }

  const updated = await db.update(orders).set(patch).where(eq(orders.id, id)).returning();

  if (body.status === "shipped") {
    await db.insert(shipments).values({
      orderId: id,
      carrier: body.carrier!,
      trackingNumber: body.trackingNumber!,
      status: "in_transit",
      eta: patch.expectedDelivery as Date,
      events: JSON.stringify([
        { at: new Date().toISOString(), label: `Shipment created with ${body.carrier}` },
        { at: new Date().toISOString(), label: `Tracking number ${body.trackingNumber} generated` },
      ]),
    });
  }
  if (body.status === "delivered") {
    await db
      .update(shipments)
      .set({ status: "delivered" })
      .where(eq(shipments.orderId, id));
  }
  if (body.status === "rejected" || body.status === "cancelled") {
    await restoreStock(id);
    if (order.paymentStatus === "paid") {
      await db.update(orders).set({ paymentStatus: "refunded" }).where(eq(orders.id, id));
    }
  }

  const targetUser = isSeller ? order.buyerId : order.sellerId;
  await notify(targetUser, {
    type: "order",
    title: `Order ${order.orderNumber} ${body.status}`,
    message:
      body.status === "rejected"
        ? `Rejected by supplier. Reason: ${body.reason}`
        : body.status === "shipped"
          ? `Dispatched via ${body.carrier}. Tracking ${body.trackingNumber}.`
          : `Status updated to ${body.status}.`,
    link: `/orders/${order.id}`,
  });

  if (body.status === "delivered") {
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
    for (const item of items) {
      if (item.productId) {
        await db
          .update(products)
          .set({ unitsSold: products.unitsSold })
          .where(eq(products.id, item.productId));
      }
    }
    await notify(order.buyerId, {
      type: "review",
      title: "Rate your purchase",
      message: `Order ${order.orderNumber} was delivered. Leave a supplier rating to help other buyers.`,
      link: `/orders/${order.id}`,
    });
  }

  return ok({ order: { ...updated[0], timeline } });
});
