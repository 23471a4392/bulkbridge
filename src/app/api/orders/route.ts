import { z } from "zod";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  orders,
  orderItems,
  cartItems,
  products,
  users,
  addresses,
  priceTiers,
} from "@/db/schema";
import { ApiError, ok, parseBody, requireUser, wrap } from "@/lib/api";
import { createOrder, type AddressInput, type OrderLineInput } from "@/lib/orders";
import { effectivePrice, num } from "@/lib/utils";
import { parseBoundedIntParam } from "@/lib/validators";

const VALID_ORDER_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;

const checkoutSchema = z.object({
  addressId: z.coerce.number().int().positive().optional(),
  address: z
    .object({
      name: z.string().min(2),
      phone: z.string().min(6),
      line1: z.string().min(4),
      line2: z.string().optional().or(z.literal("")),
      city: z.string().min(2),
      state: z.string().min(2),
      postalCode: z.string().regex(/^[0-9]{5,10}$/),
      country: z.string().optional(),
      saveAddress: z.boolean().optional(),
      label: z.string().optional(),
    })
    .optional(),
  paymentMethod: z.enum(["upi", "card", "netbanking", "wallet", "credit"]),
  notes: z.string().max(500).optional(),
  items: z
    .array(z.object({ productId: z.coerce.number().int().positive(), quantity: z.coerce.number().int().positive() }))
    .optional(),
  sellerId: z.coerce.number().int().positive().optional(),
});

export const GET = wrap(async (req) => {
  const me = await requireUser();
  const sp = req.nextUrl.searchParams;
  const scope = sp.get("scope") ?? (me.role === "manufacturer" ? "sell" : "buy");
  const status = sp.get("status");
  const q = sp.get("q")?.trim();
  const page = parseBoundedIntParam(sp.get("page"), 1, 1, 1000);
  const limit = parseBoundedIntParam(sp.get("limit"), 10, 1, 50);

  const conditions = [];
  if (scope === "sell") {
    if (me.role !== "manufacturer" && me.role !== "admin")
      throw new ApiError("Only manufacturers receive supplier orders.", 403);
    if (me.role === "manufacturer") conditions.push(eq(orders.sellerId, me.id));
  } else if (scope === "buy") {
    conditions.push(eq(orders.buyerId, me.id));
  } else if (scope !== "admin") {
    throw new ApiError("Invalid order scope.", 400);
  }
  if (scope === "admin" && me.role !== "admin") throw new ApiError("Administrator access required.", 403);
  if (status) {
    if (!VALID_ORDER_STATUSES.includes(status as (typeof VALID_ORDER_STATUSES)[number])) {
      throw new ApiError("Invalid order status filter.", 400);
    }
    conditions.push(eq(orders.status, status as never));
  }
  if (q) conditions.push(sql`${orders.orderNumber} ILIKE ${`%${q}%`}`);

  const where = conditions.length ? and(...conditions) : undefined;

  const totalRows = await db.select({ n: sql<number>`count(*)::int` }).from(orders).where(where);
  const total = Number(totalRows[0]?.n ?? 0);

  const rows = await db
    .select({ order: orders, buyer: users })
    .from(orders)
    .leftJoin(users, eq(orders.buyerId, users.id))
    .where(where)
    .orderBy(desc(orders.createdAt))
    .limit(limit)
    .offset((page - 1) * limit);

  const sellerIds = Array.from(new Set(rows.map((r) => r.order.sellerId)));
  const sellers = sellerIds.length
    ? await db.select().from(users).where(inArray(users.id, sellerIds))
    : [];
  const sellerOf = (id: number) => sellers.find((s) => s.id === id);

  const ids = rows.map((r) => r.order.id);
  const items = ids.length
    ? await db.select().from(orderItems).where(inArray(orderItems.orderId, ids))
    : [];

  const sumRows = await db
    .select({
      revenue: sql<number>`coalesce(sum(${orders.total}),0)::float`,
      pending: sql<number>`count(*) filter (where ${orders.status} = 'pending')::int`,
    })
    .from(orders)
    .where(where);

  return ok({
    items: rows.map((r) => ({
      ...r.order,
      subtotal: num(r.order.subtotal),
      gstAmount: num(r.order.gstAmount),
      shippingCost: num(r.order.shippingCost),
      discount: num(r.order.discount),
      total: num(r.order.total),
      buyer: r.buyer
        ? { id: r.buyer.id, name: r.buyer.name, businessName: r.buyer.businessName, email: r.buyer.email, phone: r.buyer.phone, city: r.buyer.city }
        : null,
      seller: (() => {
        const s = sellerOf(r.order.sellerId);
        return s
          ? { id: s.id, name: s.name, businessName: s.businessName, email: s.email, phone: s.phone, city: s.city, gstin: s.gstin, address: s.address }
          : null;
      })(),
      items: items
        .filter((i) => i.orderId === r.order.id)
        .map((i) => ({ ...i, unitPrice: num(i.unitPrice), lineTotal: num(i.lineTotal), gstRate: num(i.gstRate) })),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    revenue: Number(sumRows[0]?.revenue ?? 0),
    pendingCount: Number(sumRows[0]?.pending ?? 0),
  });
});

export const POST = wrap(async (req) => {
  const me = await requireUser();
  if (me.role === "manufacturer" || me.role === "admin")
    throw new ApiError("Supplier and admin accounts cannot place marketplace orders.", 403);

  const body = await parseBody(req, checkoutSchema);

  let address: AddressInput;
  if (body.addressId) {
    const rows = await db
      .select()
      .from(addresses)
      .where(and(eq(addresses.id, body.addressId), eq(addresses.userId, me.id)))
      .limit(1);
    if (!rows.length) throw new ApiError("Saved address not found.", 404);
    const a = rows[0];
    address = {
      name: a.name,
      phone: a.phone,
      line1: a.line2 ? `${a.line1}, ${a.line2}` : a.line1,
      city: a.city,
      state: a.state,
      postalCode: a.postalCode,
      country: a.country,
    };
  } else if (body.address) {
    address = {
      name: body.address.name,
      phone: body.address.phone,
      line1: body.address.line2
        ? `${body.address.line1}, ${body.address.line2}`
        : body.address.line1,
      city: body.address.city,
      state: body.address.state,
      postalCode: body.address.postalCode,
      country: body.address.country ?? "India",
    };
    if (body.address.saveAddress) {
      await db.insert(addresses).values({
        userId: me.id,
        label: body.address.label ?? "Shipping",
        name: body.address.name,
        phone: body.address.phone,
        line1: body.address.line1,
        line2: body.address.line2 || null,
        city: body.address.city,
        state: body.address.state,
        postalCode: body.address.postalCode,
        country: body.address.country ?? "India",
      });
    }
  } else {
    throw new ApiError("Select a saved address or enter a shipping address.", 400);
  }

  /* --------------------------- assemble the lines -------------------------- */
  type Pending = { sellerId: number; lines: OrderLineInput[]; cartIds: number[] };
  const buckets = new Map<number, Pending>();

  const addLine = (bucket: Pending, line: OrderLineInput) => bucket.lines.push(line);

  if (body.items?.length) {
    const ids = body.items.map((i) => i.productId);
    const rows = await db
      .select({ product: products, seller: users })
      .from(products)
      .innerJoin(users, eq(products.sellerId, users.id))
      .where(inArray(products.id, ids));

    for (const entry of body.items) {
      const row = rows.find((r) => r.product.id === entry.productId);
      if (!row) throw new ApiError(`Product ${entry.productId} no longer exists.`, 404);
      if (row.product.status !== "approved") throw new ApiError(`"${row.product.name}" is not approved for sale.`, 400);
      if (row.seller.suspended) throw new ApiError(`"${row.seller.businessName}" is suspended.`, 400);
      if (row.product.sellerId === me.id) throw new ApiError("You cannot purchase your own product.", 400);
      if (entry.quantity < row.product.moq)
        throw new ApiError(`"${row.product.name}" requires a minimum of ${row.product.moq} ${row.product.unit}.`, 400);
      if (entry.quantity > row.product.stock)
        throw new ApiError(`Only ${row.product.stock} ${row.product.unit} of "${row.product.name}" available.`, 400);

      const tiers = await db.select().from(priceTiers).where(eq(priceTiers.productId, row.product.id));
      const unitPrice = effectivePrice(num(row.product.price), entry.quantity, tiers);
      const bucket = buckets.get(row.product.sellerId) ?? { sellerId: row.product.sellerId, lines: [], cartIds: [] };
      addLine(bucket, {
        productId: row.product.id,
        productName: row.product.name,
        sku: row.product.sku,
        imageUrl: row.product.imageUrl,
        unitPrice,
        quantity: entry.quantity,
        gstRate: num(row.product.gstRate),
      });
      buckets.set(row.product.sellerId, bucket);
    }
  } else {
    const cartRows = await db
      .select({ item: cartItems, product: products, seller: users })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .innerJoin(users, eq(products.sellerId, users.id))
      .where(eq(cartItems.userId, me.id));

    if (!cartRows.length) throw new ApiError("Your cart is empty.", 400);

    const tiersAll = await db
      .select()
      .from(priceTiers)
      .where(inArray(priceTiers.productId, cartRows.map((r) => r.product.id)));

    for (const row of cartRows) {
      if (row.product.status !== "approved")
        throw new ApiError(`"${row.product.name}" is not approved for sale yet. Remove it to continue.`, 400);
      if (row.seller.suspended)
        throw new ApiError(`"${row.seller.businessName}" is suspended. Remove their products to continue.`, 400);
      if (row.product.sellerId === me.id)
        throw new ApiError("You cannot purchase your own product.", 400);
      if (row.item.quantity < row.product.moq)
        throw new ApiError(`"${row.product.name}" requires a minimum of ${row.product.moq} ${row.product.unit}.`, 400);
      if (row.item.quantity > row.product.stock)
        throw new ApiError(`Only ${row.product.stock} ${row.product.unit} of "${row.product.name}" available.`, 400);

      const unitPrice = effectivePrice(
        num(row.product.price),
        row.item.quantity,
        tiersAll.filter((t) => t.productId === row.product.id)
      );
      const bucket = buckets.get(row.product.sellerId) ?? { sellerId: row.product.sellerId, lines: [], cartIds: [] };
      bucket.cartIds.push(row.item.id);
      addLine(bucket, {
        productId: row.product.id,
        productName: row.product.name,
        sku: row.product.sku,
        imageUrl: row.product.imageUrl,
        unitPrice,
        quantity: row.item.quantity,
        gstRate: num(row.product.gstRate),
      });
      buckets.set(row.product.sellerId, bucket);
    }
  }

  if (!buckets.size) throw new ApiError("Nothing to check out.", 400);

  const created = [];
  for (const bucket of buckets.values()) {
    const result = await createOrder({
      buyerId: me.id,
      sellerId: bucket.sellerId,
      lines: bucket.lines,
      address,
      paymentMethod: body.paymentMethod,
      paymentMode: "simulated",
      notes: body.notes ?? null,
    });
    created.push({
      ...result,
      lineCount: bucket.lines.length,
      units: bucket.lines.reduce((s, l) => s + l.quantity, 0),
    });
    if (bucket.cartIds.length) {
      await db.delete(cartItems).where(inArray(cartItems.id, bucket.cartIds));
    }
  }

  return ok(
    {
      orders: created.map((c) => ({
        id: c.order.id,
        orderNumber: c.order.orderNumber,
        sellerId: c.order.sellerId,
        total: c.totals.total,
        units: c.units,
        itemCount: c.lineCount,
        status: c.order.status,
      })),
      grandTotal: round2Total(created.map((c) => c.totals.total)),
      paymentMethod: body.paymentMethod,
    },
    201
  );
});

function round2Total(values: number[]) {
  return Math.round(values.reduce((s, v) => s + v, 0) * 100) / 100;
}
