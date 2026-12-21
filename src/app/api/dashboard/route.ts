import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  orders,
  orderItems,
  products,
  quotations,
  inquiries,
  reviews,
  cartItems,
  wishlists,
  notifications,
  users,
  categories,
} from "@/db/schema";
import { ApiError, ok, requireUser, wrap } from "@/lib/api";
import { num, round2 } from "@/lib/utils";

export const GET = wrap(async () => {
  const me = await requireUser();

  if (me.role === "admin") {
    throw new ApiError("Administrators should use /api/admin/stats.", 400);
  }

  if (me.role === "manufacturer") {
    const [
      productAgg,
      statusAgg,
      orderAgg,
      monthly,
      lowStock,
      topProducts,
      quoteAgg,
      inquiryAgg,
      recentOrders,
      reviewAgg,
    ] = await Promise.all([
      db
        .select({
          total: sql<number>`count(*)::int`,
          approved: sql<number>`count(*) filter (where ${products.status} = 'approved')::int`,
          pending: sql<number>`count(*) filter (where ${products.status} = 'pending')::int`,
          rejected: sql<number>`count(*) filter (where ${products.status} = 'rejected')::int`,
          stock: sql<number>`coalesce(sum(${products.stock}),0)::int`,
          stockValue: sql<number>`coalesce(sum(${products.stock} * ${products.price}::numeric),0)::float`,
          unitsSold: sql<number>`coalesce(sum(${products.unitsSold}),0)::int`,
        })
        .from(products)
        .where(eq(products.sellerId, me.id)),
      db
        .select({ status: orders.status, n: sql<number>`count(*)::int` })
        .from(orders)
        .where(eq(orders.sellerId, me.id))
        .groupBy(orders.status),
      db
        .select({
          n: sql<number>`count(*)::int`,
          revenue: sql<number>`coalesce(sum(${orders.total}),0)::float`,
          paid: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.paymentStatus} = 'paid'),0)::float`,
          delivered: sql<number>`count(*) filter (where ${orders.status} = 'delivered')::int`,
        })
        .from(orders)
        .where(eq(orders.sellerId, me.id)),
      db
        .select({
          month: sql<string>`to_char(${orders.createdAt}, 'YYYY-MM')`,
          revenue: sql<number>`coalesce(sum(${orders.total}),0)::float`,
          orders: sql<number>`count(*)::int`,
        })
        .from(orders)
        .where(eq(orders.sellerId, me.id))
        .groupBy(sql`to_char(${orders.createdAt}, 'YYYY-MM')`)
        .orderBy(desc(sql`to_char(${orders.createdAt}, 'YYYY-MM')`))
        .limit(12),
      db
        .select()
        .from(products)
        .where(and(eq(products.sellerId, me.id), sql`${products.stock} <= ${products.lowStockThreshold}`))
        .orderBy(products.stock)
        .limit(10),
      db
        .select({
          name: orderItems.productName,
          units: sql<number>`coalesce(sum(${orderItems.quantity}),0)::int`,
          revenue: sql<number>`coalesce(sum(${orderItems.lineTotal}),0)::float`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .where(eq(orders.sellerId, me.id))
        .groupBy(orderItems.productName)
        .orderBy(desc(sql`sum(${orderItems.quantity})`))
        .limit(5),
      db
        .select({
          total: sql<number>`count(*)::int`,
          open: sql<number>`count(*) filter (where ${quotations.status} IN ('requested','quoted','countered'))::int`,
          won: sql<number>`count(*) filter (where ${quotations.status} = 'accepted')::int`,
        })
        .from(quotations)
        .where(eq(quotations.sellerId, me.id)),
      db
        .select({
          total: sql<number>`count(*)::int`,
          open: sql<number>`count(*) filter (where ${inquiries.status} = 'open')::int`,
        })
        .from(inquiries)
        .where(eq(inquiries.sellerId, me.id)),
      db
        .select({ order: orders, buyer: users })
        .from(orders)
        .leftJoin(users, eq(orders.buyerId, users.id))
        .where(eq(orders.sellerId, me.id))
        .orderBy(desc(orders.createdAt))
        .limit(6),
      db
        .select({ avg: sql<number>`coalesce(avg(${reviews.rating}),0)::float`, n: sql<number>`count(*)::int` })
        .from(reviews)
        .where(eq(reviews.sellerId, me.id)),
    ]);

    const p = productAgg[0];
    const o = orderAgg[0];
    return ok({
      role: "manufacturer",
      stats: {
        products: Number(p?.total ?? 0),
        approved: Number(p?.approved ?? 0),
        pendingApproval: Number(p?.pending ?? 0),
        rejected: Number(p?.rejected ?? 0),
        stockUnits: Number(p?.stock ?? 0),
        stockValue: round2(num(p?.stockValue ?? 0)),
        orders: Number(o?.n ?? 0),
        revenue: round2(num(o?.revenue ?? 0)),
        paidRevenue: round2(num(o?.paid ?? 0)),
        deliveredOrders: Number(o?.delivered ?? 0),
        unitsSold: Number(p?.unitsSold ?? 0),
        quotations: Number(quoteAgg[0]?.total ?? 0),
        openQuotations: Number(quoteAgg[0]?.open ?? 0),
        wonQuotations: Number(quoteAgg[0]?.won ?? 0),
        inquiries: Number(inquiryAgg[0]?.total ?? 0),
        openInquiries: Number(inquiryAgg[0]?.open ?? 0),
        avgRating: round2(num(reviewAgg[0]?.avg ?? 0)),
        reviewCount: Number(reviewAgg[0]?.n ?? 0),
      },
      ordersByStatus: statusAgg.map((s) => ({ status: s.status, count: Number(s.n) })),
      monthly: monthly
        .slice()
        .reverse()
        .map((m) => ({ month: m.month, revenue: round2(num(m.revenue)), orders: Number(m.orders) })),
      lowStock: lowStock.map((l) => ({ id: l.id, name: l.name, sku: l.sku, stock: l.stock, unit: l.unit, threshold: l.lowStockThreshold })),
      topProducts: topProducts.map((t) => ({ name: t.name, units: Number(t.units), revenue: round2(num(t.revenue)) })),
      recentOrders: recentOrders.map((r) => ({
        id: r.order.id,
        orderNumber: r.order.orderNumber,
        status: r.order.status,
        paymentStatus: r.order.paymentStatus,
        total: round2(num(r.order.total)),
        createdAt: r.order.createdAt,
        buyer: r.buyer?.businessName ?? r.buyer?.name ?? "—",
      })),
    });
  }

  /* ------------------------- wholesaler / retailer ------------------------- */
  const [orderAgg, statusAgg, monthly, recentOrders, quoteAgg, cartCount, wishlistCount, unread, categorySpend, reviewCount] =
    await Promise.all([
      db
        .select({
          n: sql<number>`count(*)::int`,
          spend: sql<number>`coalesce(sum(${orders.total}),0)::float`,
          delivered: sql<number>`count(*) filter (where ${orders.status} = 'delivered')::int`,
          inTransit: sql<number>`count(*) filter (where ${orders.status} IN ('accepted','processing','shipped'))::int`,
          unpaid: sql<number>`count(*) filter (where ${orders.paymentStatus} = 'unpaid')::int`,
        })
        .from(orders)
        .where(eq(orders.buyerId, me.id)),
      db
        .select({ status: orders.status, n: sql<number>`count(*)::int` })
        .from(orders)
        .where(eq(orders.buyerId, me.id))
        .groupBy(orders.status),
      db
        .select({
          month: sql<string>`to_char(${orders.createdAt}, 'YYYY-MM')`,
          spend: sql<number>`coalesce(sum(${orders.total}),0)::float`,
        })
        .from(orders)
        .where(eq(orders.buyerId, me.id))
        .groupBy(sql`to_char(${orders.createdAt}, 'YYYY-MM')`)
        .orderBy(desc(sql`to_char(${orders.createdAt}, 'YYYY-MM')`))
        .limit(12),
      db
        .select({ order: orders, seller: users })
        .from(orders)
        .leftJoin(users, eq(orders.sellerId, users.id))
        .where(eq(orders.buyerId, me.id))
        .orderBy(desc(orders.createdAt))
        .limit(6),
      db
        .select({
          total: sql<number>`count(*)::int`,
          open: sql<number>`count(*) filter (where ${quotations.status} IN ('requested','quoted','countered'))::int`,
        })
        .from(quotations)
        .where(eq(quotations.buyerId, me.id)),
      db
        .select({ n: sql<number>`count(*)::int`, units: sql<number>`coalesce(sum(${cartItems.quantity}),0)::int` })
        .from(cartItems)
        .where(eq(cartItems.userId, me.id)),
      db.select({ n: sql<number>`count(*)::int` }).from(wishlists).where(eq(wishlists.userId, me.id)),
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(notifications)
        .where(and(eq(notifications.userId, me.id), eq(notifications.read, false))),
      db
        .select({
          name: categories.name,
          spend: sql<number>`coalesce(sum(${orderItems.lineTotal}),0)::float`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .innerJoin(products, eq(orderItems.productId, products.id))
        .innerJoin(categories, eq(products.categoryId, categories.id))
        .where(eq(orders.buyerId, me.id))
        .groupBy(categories.name)
        .orderBy(desc(sql`sum(${orderItems.lineTotal})`))
        .limit(6),
      db.select({ n: sql<number>`count(*)::int` }).from(reviews).where(eq(reviews.userId, me.id)),
    ]);

  const o = orderAgg[0];
  return ok({
    role: me.role,
    stats: {
      orders: Number(o?.n ?? 0),
      spend: round2(num(o?.spend ?? 0)),
      delivered: Number(o?.delivered ?? 0),
      inTransit: Number(o?.inTransit ?? 0),
      unpaid: Number(o?.unpaid ?? 0),
      quotations: Number(quoteAgg[0]?.total ?? 0),
      openQuotations: Number(quoteAgg[0]?.open ?? 0),
      cartItems: Number(cartCount[0]?.n ?? 0),
      cartUnits: Number(cartCount[0]?.units ?? 0),
      wishlistItems: Number(wishlistCount[0]?.n ?? 0),
      unreadNotifications: Number(unread[0]?.n ?? 0),
      reviewsWritten: Number(reviewCount[0]?.n ?? 0),
    },
    ordersByStatus: statusAgg.map((s) => ({ status: s.status, count: Number(s.n) })),
    monthly: monthly
      .slice()
      .reverse()
      .map((m) => ({ month: m.month, spend: round2(num(m.spend)) })),
    categorySpend: categorySpend.map((c) => ({ name: c.name, spend: round2(num(c.spend)) })),
    recentOrders: recentOrders.map((r) => ({
      id: r.order.id,
      orderNumber: r.order.orderNumber,
      status: r.order.status,
      paymentStatus: r.order.paymentStatus,
      total: round2(num(r.order.total)),
      createdAt: r.order.createdAt,
      seller: r.seller?.businessName ?? r.seller?.name ?? "—",
    })),
    recommended: (
      await db
        .select({ product: products })
        .from(products)
        .innerJoin(users, eq(products.sellerId, users.id))
        .where(and(eq(products.status, "approved"), eq(users.suspended, false), sql`${products.stock} > 0`))
        .orderBy(desc(sql`${products.ratingAvg}::numeric`), desc(products.unitsSold))
        .limit(4)
    ).map((r) => ({ ...r.product, price: num(r.product.price), ratingAvg: num(r.product.ratingAvg) })),
  });
});


