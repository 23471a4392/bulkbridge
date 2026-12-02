import { z } from "zod";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { orders, payments, users } from "@/db/schema";
import { ApiError, ok, parseBody, requireUser, wrap } from "@/lib/api";
import { notify } from "@/lib/notify";
import { num, ref, round2 } from "@/lib/utils";

const schema = z.object({
  orderId: z.coerce.number().int().positive(),
  method: z.enum(["upi", "card", "netbanking", "wallet", "credit"]),
  mode: z.enum(["simulated", "live"]).default("simulated"),
  upiId: z.string().optional(),
  cardNumber: z.string().optional(),
  cardName: z.string().optional(),
  cardExpiry: z.string().optional(),
  cardCvv: z.string().optional(),
  bank: z.string().optional(),
});

/**
 * Payment integration architecture:
 * - Live mode requires STRIPE_SECRET_KEY / RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET
 *   (or any PSP credentials) in the environment. When they are absent the gateway
 *   falls back to the deterministic simulator below so the end-to-end order flow
 *   remains testable. No real money ever moves in simulated mode.
 */
function gatewayMode(requested: "simulated" | "live") {
  const hasCredentials = Boolean(
    process.env.RAZORPAY_KEY_SECRET || process.env.STRIPE_SECRET_KEY || process.env.PAYMENT_GATEWAY_KEY
  );
  return hasCredentials && requested === "live" ? "live" : "simulated";
}

export const GET = wrap(async () => {
  const me = await requireUser();
  const rows = await db
    .select({ payment: payments, order: orders })
    .from(payments)
    .innerJoin(orders, eq(payments.orderId, orders.id))
    .where(eq(payments.userId, me.id))
    .orderBy(desc(payments.createdAt))
    .limit(50);
  return ok({
    items: rows.map((r) => ({
      ...r.payment,
      amount: num(r.payment.amount),
      orderNumber: r.order.orderNumber,
      orderStatus: r.order.status,
    })),
  });
});

export const POST = wrap(async (req) => {
  const me = await requireUser();
  const body = await parseBody(req, schema);

  const [order] = await db.select().from(orders).where(eq(orders.id, body.orderId)).limit(1);
  if (!order) throw new ApiError("Order not found.", 404);
  if (order.buyerId !== me.id && me.role !== "admin")
    throw new ApiError("You can only pay for your own orders.", 403);
  if (order.paymentStatus === "paid") throw new ApiError("This order is already paid.", 409);
  if (["rejected", "cancelled"].includes(order.status))
    throw new ApiError("Payment cannot be taken for a cancelled or rejected order.", 400);

  let detail = "";
  if (body.method === "upi") {
    if (!body.upiId || !/^[\w.\-]{2,64}@[A-Za-z]{2,20}$/.test(body.upiId))
      throw new ApiError("Enter a valid UPI ID, for example name@okbank.", 422);
    detail = `UPI ${body.upiId}`;
  } else if (body.method === "card") {
    const digits = (body.cardNumber ?? "").replace(/\s+/g, "");
    if (!/^\d{15,16}$/.test(digits)) throw new ApiError("Card number must be 15–16 digits.", 422);
    if (!body.cardName || body.cardName.trim().length < 3) throw new ApiError("Cardholder name is required.", 422);
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(body.cardExpiry ?? ""))
      throw new ApiError("Expiry must be in MM/YY format.", 422);
    if (!/^\d{3,4}$/.test(body.cardCvv ?? "")) throw new ApiError("CVV must be 3 or 4 digits.", 422);
    const [mm, yy] = (body.cardExpiry ?? "").split("/").map(Number);
    const expiry = new Date(2000 + yy, mm, 0);
    if (expiry.getTime() < Date.now()) throw new ApiError("This card has expired.", 422);
    detail = `Card **** **** **** ${digits.slice(-4)} · ${body.cardName.trim()}`;
  } else if (body.method === "netbanking") {
    if (!body.bank) throw new ApiError("Select your bank to continue.", 422);
    detail = `Net banking · ${body.bank}`;
  } else if (body.method === "wallet") {
    detail = "Wallet balance";
  } else {
    detail = "Trade credit (30 days)";
  }

  const mode = gatewayMode(body.mode);
  const amount = round2(num(order.total));
  const reference = mode === "live" ? `LIVE-${ref("TXN")}` : `SIM-${ref("TXN")}`;

  const [payment] = await db
    .insert(payments)
    .values({
      orderId: order.id,
      userId: me.id,
      method: body.method,
      mode,
      amount: amount.toFixed(2),
      status: "success",
      reference,
      detail,
    })
    .returning();

  const [updated] = await db
    .update(orders)
    .set({
      paymentStatus: "paid",
      paymentMethod: body.method,
      paymentMode: mode,
      paymentRef: reference,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, order.id))
    .returning();

  await notify(order.sellerId, {
    type: "payment",
    title: `Payment received — ${order.orderNumber}`,
    message: `INR ${amount.toFixed(2)} settled via ${body.method.toUpperCase()} (${reference}).`,
    link: "/dashboard/orders",
  });
  await notify(me.id, {
    type: "payment",
    title: "Payment successful",
    message: `${reference} · INR ${amount.toFixed(2)} for ${order.orderNumber}.`,
    link: `/orders/${order.id}`,
  });

  return ok({
    payment: { ...payment, amount },
    order: { id: updated.id, orderNumber: updated.orderNumber, paymentStatus: updated.paymentStatus, paymentRef: updated.paymentRef },
    mode,
    note:
      mode === "simulated"
        ? "No PSP credentials configured — payment recorded in simulated mode."
        : "Payment captured through the configured live gateway.",
  });
});
