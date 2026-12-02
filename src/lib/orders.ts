import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { orders, orderItems, products, users, notifications } from "@/db/schema";
import { notify, pushTimeline } from "@/lib/notify";
import { num, round2, shippingCostFor } from "@/lib/utils";

export type OrderLineInput = {
  productId: number;
  productName: string;
  sku: string | null;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  gstRate: number;
};

export type AddressInput = {
  name: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
};

export async function nextOrderNumber() {
  const year = new Date().getFullYear();
  const rows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(orders)
    .where(sql`${orders.orderNumber} LIKE ${`BB-${year}-%`}`);
  return `BB-${year}-${String(10000 + Number(rows[0]?.n ?? 0) + 1)}`;
}

export async function createOrder(input: {
  buyerId: number;
  sellerId: number;
  lines: OrderLineInput[];
  address: AddressInput;
  paymentMethod?: string | null;
  paymentMode?: string;
  notes?: string | null;
  quotationId?: number | null;
  discount?: number;
  shippingOverride?: number;
  decrementStock?: boolean;
}): Promise<{
  order: typeof orders.$inferSelect;
  totals: { subtotal: number; gst: number; shipping: number; discount: number; total: number };
}> {
  if (!input.lines.length) throw new Error("Cannot create an order without line items.");

  const subtotal = round2(input.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
  const gst = round2(
    input.lines.reduce((s, l) => s + (l.unitPrice * l.quantity * l.gstRate) / 100, 0)
  );
  const discount = round2(input.discount ?? 0);
  const units = input.lines.reduce((s, l) => s + l.quantity, 0);
  const shipping = input.shippingOverride ?? shippingCostFor(subtotal, units);
  const total = round2(subtotal + gst + shipping - discount);
  const orderNumber = await nextOrderNumber();

  const [order] = await db
    .insert(orders)
    .values({
      orderNumber,
      buyerId: input.buyerId,
      sellerId: input.sellerId,
      quotationId: input.quotationId ?? null,
      subtotal: subtotal.toFixed(2),
      gstAmount: gst.toFixed(2),
      discount: discount.toFixed(2),
      shippingCost: shipping.toFixed(2),
      total: total.toFixed(2),
      status: "pending",
      paymentStatus: "unpaid",
      paymentMethod: input.paymentMethod ?? null,
      paymentMode: input.paymentMode ?? "simulated",
      shipName: input.address.name,
      shipPhone: input.address.phone,
      shipLine1: input.address.line1,
      shipCity: input.address.city,
      shipState: input.address.state,
      shipPostalCode: input.address.postalCode,
      shipCountry: input.address.country ?? "India",
      notes: input.notes ?? null,
      timeline: JSON.stringify(
        pushTimeline(null, { status: "pending", label: "Order placed", by: "Buyer" })
      ),
    })
    .returning();

  await db.insert(orderItems).values(
    input.lines.map((l) => ({
      orderId: order.id,
      productId: l.productId,
      productName: l.productName,
      sku: l.sku,
      imageUrl: l.imageUrl,
      unitPrice: l.unitPrice.toFixed(2),
      quantity: l.quantity,
      gstRate: l.gstRate.toFixed(2),
      lineTotal: round2(l.unitPrice * l.quantity * (1 + l.gstRate / 100)).toFixed(2),
    }))
  );

  if (input.decrementStock !== false) {
    for (const line of input.lines) {
      await db
        .update(products)
        .set({
          stock: sql`GREATEST(${products.stock} - ${line.quantity}, 0)`,
          unitsSold: sql`${products.unitsSold} + ${line.quantity}`,
        })
        .where(eq(products.id, line.productId));

      const [p] = await db.select().from(products).where(eq(products.id, line.productId)).limit(1);
      if (p && p.stock <= p.lowStockThreshold) {
        await notify(p.sellerId, {
          type: "stock",
          title: "Low stock alert",
          message: `${p.name} has only ${p.stock} ${p.unit} left (threshold ${p.lowStockThreshold}).`,
          link: "/dashboard/inventory",
        });
      }
    }
  }

  const buyer = (await db.select().from(users).where(eq(users.id, input.buyerId)).limit(1))[0];
  await notify(input.sellerId, {
    type: "order",
    title: `New order ${orderNumber}`,
    message: `${buyer?.businessName ?? buyer?.name ?? "A buyer"} ordered ${units} units worth ₹${total.toLocaleString("en-IN")}.`,
    link: "/dashboard/orders",
  });
  await notify(input.buyerId, {
    type: "order",
    title: `Order ${orderNumber} placed`,
    message: `We have sent your order to the supplier for acceptance. Total ₹${total.toLocaleString("en-IN")}.`,
    link: `/orders/${order.id}`,
  });

  return { order, totals: { subtotal, gst, shipping, discount, total } };
}

export async function restoreStock(orderId: number) {
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const item of items) {
    if (!item.productId) continue;
    await db
      .update(products)
      .set({
        stock: sql`${products.stock} + ${item.quantity}`,
        unitsSold: sql`GREATEST(${products.unitsSold} - ${item.quantity}, 0)`,
      })
      .where(eq(products.id, item.productId));
  }
}

export async function unreadCountFor(userId: number) {
  const rows = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.read, false)));
  return Number(rows[0]?.n ?? 0);
}

export function orderTotals(order: typeof orders.$inferSelect) {
  return {
    subtotal: num(order.subtotal),
    gst: num(order.gstAmount),
    shipping: num(order.shippingCost),
    discount: num(order.discount),
    total: num(order.total),
  };
}
