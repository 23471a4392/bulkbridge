import { z } from "zod";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { cartItems, products, users, priceTiers } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, wrap } from "@/lib/api";
import { effectivePrice, num, round2, shippingCostFor } from "@/lib/utils";
import { getCurrentUser } from "@/lib/auth";

type CartLine = {
  id: number;
  quantity: number;
  product: {
    id: number;
    name: string;
    sku: string | null;
    imageUrl: string | null;
    unit: string;
    moq: number;
    stock: number;
    price: number;
    gstRate: number;
    status: string;
  };
  seller: { id: number; name: string; businessName: string | null; verified: boolean };
  unitPrice: number;
  taxable: number;
  gst: number;
  lineTotal: number;
  issues: string[];
};

async function buildCart(userId: number) {
  const rows = await db
    .select({ item: cartItems, product: products, seller: users })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .innerJoin(users, eq(products.sellerId, users.id))
    .where(eq(cartItems.userId, userId));

  const productIds = rows.map((r) => r.product.id);
  const tiers = productIds.length
    ? await db.select().from(priceTiers).where(inArray(priceTiers.productId, productIds))
    : [];

  const lines: CartLine[] = rows.map((r) => {
    const tierList = tiers.filter((t) => t.productId === r.product.id);
    const unitPrice = effectivePrice(num(r.product.price), r.item.quantity, tierList);
    const taxable = round2(unitPrice * r.item.quantity);
    const gst = round2((taxable * num(r.product.gstRate)) / 100);
    const issues: string[] = [];
    if (r.item.quantity < r.product.moq) issues.push(`Minimum order quantity is ${r.product.moq} ${r.product.unit}`);
    if (r.product.stock < r.item.quantity) issues.push(`Only ${r.product.stock} in stock`);
    if (r.product.status !== "approved") issues.push("Awaiting marketplace approval");
    if (r.seller.suspended) issues.push("Supplier account suspended");
    return {
      id: r.item.id,
      quantity: r.item.quantity,
      product: {
        id: r.product.id,
        name: r.product.name,
        sku: r.product.sku,
        imageUrl: r.product.imageUrl,
        unit: r.product.unit,
        moq: r.product.moq,
        stock: r.product.stock,
        price: num(r.product.price),
        gstRate: num(r.product.gstRate),
        status: r.product.status,
      },
      seller: {
        id: r.seller.id,
        name: r.seller.name,
        businessName: r.seller.businessName,
        verified: r.seller.verificationStatus === "verified",
      },
      unitPrice,
      taxable,
      gst,
      lineTotal: round2(taxable + gst),
      issues,
    };
  });

  const groups = new Map<number, { sellerId: number; sellerName: string; lines: CartLine[]; subtotal: number; gst: number; shipping: number; total: number; blocked: boolean }>();
  for (const line of lines) {
    const g =
      groups.get(line.seller.id) ??
      {
        sellerId: line.seller.id,
        sellerName: line.seller.businessName ?? line.seller.name,
        lines: [],
        subtotal: 0,
        gst: 0,
        shipping: 0,
        total: 0,
        blocked: false,
      };
    g.lines.push(line);
    g.subtotal = round2(g.subtotal + line.taxable);
    g.gst = round2(g.gst + line.gst);
    if (line.issues.length) g.blocked = true;
    groups.set(line.seller.id, g);
  }
  const sellerGroups = Array.from(groups.values()).map((g) => {
    const units = g.lines.reduce((s, l) => s + l.quantity, 0);
    g.shipping = shippingCostFor(g.subtotal, units);
    g.total = round2(g.subtotal + g.gst + g.shipping);
    return g;
  });

  const totals = {
    subtotal: round2(sellerGroups.reduce((s, g) => s + g.subtotal, 0)),
    gst: round2(sellerGroups.reduce((s, g) => s + g.gst, 0)),
    shipping: round2(sellerGroups.reduce((s, g) => s + g.shipping, 0)),
    total: round2(sellerGroups.reduce((s, g) => s + g.total, 0)),
    units: lines.reduce((s, l) => s + l.quantity, 0),
  };

  return { lines, sellerGroups, totals, count: lines.length };
}

export const GET = wrap(async (req) => {
  const user = await getCurrentUser();
  if (!user) throw new ApiError("Authentication required.", 401);
  if (req.nextUrl.searchParams.get("countOnly") === "true") {
    const rows = await db
      .select({ n: sql<number>`coalesce(sum(${cartItems.quantity}),0)::int` })
      .from(cartItems)
      .where(eq(cartItems.userId, user.id));
    return ok({ count: Number(rows[0]?.n ?? 0) });
  }
  if (user.role === "manufacturer" || user.role === "admin")
    return ok({ lines: [], sellerGroups: [], totals: { subtotal: 0, gst: 0, shipping: 0, total: 0, units: 0 }, count: 0, notice: "Supplier accounts purchase through quotations." });
  return ok(await buildCart(user.id));
});

export const POST = wrap(async (req) => {
  const me = await requireRole("retailer", "wholesaler");
  const body = await parseBody(
    req,
    z.object({ productId: z.coerce.number().int().positive(), quantity: z.coerce.number().int().positive() })
  );

  const rows = await db
    .select({ product: products, seller: users })
    .from(products)
    .innerJoin(users, eq(products.sellerId, users.id))
    .where(eq(products.id, body.productId))
    .limit(1);
  const row = rows[0];
  if (!row) throw new ApiError("Product not found.", 404);
  if (row.product.status !== "approved") throw new ApiError("This product is not available for purchase yet.", 400);
  if (row.seller.suspended) throw new ApiError("This supplier is currently suspended.", 400);
  if (row.product.sellerId === me.id) throw new ApiError("You cannot buy your own product.", 400);
  if (body.quantity < row.product.moq)
    throw new ApiError(`Minimum order quantity for this product is ${row.product.moq} ${row.product.unit}.`, 400);
  if (row.product.stock < body.quantity)
    throw new ApiError(`Only ${row.product.stock} ${row.product.unit} available in stock.`, 400);

  const existing = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.userId, me.id), eq(cartItems.productId, body.productId)))
    .limit(1);

  if (existing.length) {
    const next = existing[0].quantity + body.quantity;
    if (next > row.product.stock)
      throw new ApiError(`Cart quantity would exceed available stock (${row.product.stock}).`, 400);
    await db.update(cartItems).set({ quantity: next }).where(eq(cartItems.id, existing[0].id));
  } else {
    await db.insert(cartItems).values({ userId: me.id, productId: body.productId, quantity: body.quantity });
  }

  return ok(await buildCart(me.id), 201);
});

export const PATCH = wrap(async (req) => {
  const me = await requireRole("retailer", "wholesaler");
  const body = await parseBody(
    req,
    z.object({ itemId: z.coerce.number().int().positive(), quantity: z.coerce.number().int().positive() })
  );
  const rows = await db
    .select({ item: cartItems, product: products })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .where(and(eq(cartItems.id, body.itemId), eq(cartItems.userId, me.id)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new ApiError("Cart item not found.", 404);
  if (body.quantity > row.product.stock)
    throw new ApiError(`Only ${row.product.stock} ${row.product.unit} available.`, 400);
  if (body.quantity < row.product.moq)
    throw new ApiError(`Minimum order quantity is ${row.product.moq}.`, 400);
  await db.update(cartItems).set({ quantity: body.quantity }).where(eq(cartItems.id, body.itemId));
  return ok(await buildCart(me.id));
});

export const DELETE = wrap(async (req) => {
  const me = await requireRole("retailer", "wholesaler");
  const itemId = Number(req.nextUrl.searchParams.get("itemId"));
  const all = req.nextUrl.searchParams.get("all") === "true";
  if (all) {
    await db.delete(cartItems).where(eq(cartItems.userId, me.id));
  } else {
    if (!itemId) throw new ApiError("itemId is required.", 400);
    await db.delete(cartItems).where(and(eq(cartItems.id, itemId), eq(cartItems.userId, me.id)));
  }
  return ok(await buildCart(me.id));
});
