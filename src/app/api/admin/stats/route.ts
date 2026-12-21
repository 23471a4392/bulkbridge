import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  users,
  products,
  orders,
  orderItems,
  categories,
  quotations,
  tickets,
  reviews,
  auditLogs,
} from "@/db/schema";
import { ok, requireRole, wrap } from "@/lib/api";
import { num, round2 } from "@/lib/utils";

export const GET = wrap(async () => {
  await requireRole("admin");

  const [
    userRows,
    roleRows,
    productRows,
    orderRows,
    revenueRows,
    pendingVerification,
    pendingProducts,
    openTickets,
    quoteRows,
    reviewRows,
    categoryRows,
    statusRows,
    monthlyRows,
    topProductRows,
    lowStockRows,
    activityRows,
  ] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(users),
    db.select({ role: users.role, n: sql<number>`count(*)::int` }).from(users).groupBy(users.role),
    db
      .select({ n: sql<number>`count(*)::int`, stock: sql<number>`coalesce(sum(${products.stock}),0)::int` })
      .from(products),
    db.select({ n: sql<number>`count(*)::int` }).from(orders),
    db
      .select({
        gross: sql<number>`coalesce(sum(${orders.total}),0)::float`,
        paid: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.paymentStatus} = 'paid'),0)::float`,
        delivered: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.status} = 'delivered'),0)::float`,
      })
      .from(orders),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.verificationStatus, "pending"), sql`${users.role} <> 'retailer'`)),
    db.select({ n: sql<number>`count(*)::int` }).from(products).where(eq(products.status, "pending")),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(tickets)
      .where(sql`${tickets.status} IN ('open','in_progress')`),
    db.select({ n: sql<number>`count(*)::int`, active: sql<number>`count(*) filter (where ${quotations.status} IN ('requested','quoted','countered'))::int` }).from(quotations),
    db
      .select({ avg: sql<number>`coalesce(avg(${reviews.rating}),0)::float`, n: sql<number>`count(*)::int` })
      .from(reviews),
    db
      .select({ name: categories.name, n: sql<number>`count(${products.id})::int` })
      .from(categories)
      .leftJoin(products, eq(products.categoryId, categories.id))
      .groupBy(categories.id)
      .orderBy(desc(sql`count(${products.id})`))
      .limit(8),
    db.select({ status: orders.status, n: sql<number>`count(*)::int` }).from(orders).groupBy(orders.status),
    db
      .select({
        month: sql<string>`to_char(${orders.createdAt}, 'YYYY-MM')`,
        revenue: sql<number>`coalesce(sum(${orders.total}),0)::float`,
        orders: sql<number>`count(*)::int`,
      })
      .from(orders)
      .groupBy(sql`to_char(${orders.createdAt}, 'YYYY-MM')`)
      .orderBy(desc(sql`to_char(${orders.createdAt}, 'YYYY-MM')`))
      .limit(12),
    db
      .select({
        name: orderItems.productName,
        units: sql<number>`coalesce(sum(${orderItems.quantity}),0)::int`,
        revenue: sql<number>`coalesce(sum(${orderItems.lineTotal}),0)::float`,
      })
      .from(orderItems)
      .groupBy(orderItems.productName)
      .orderBy(desc(sql`sum(${orderItems.quantity})`))
      .limit(6),
    db
      .select({ product: products, seller: users })
      .from(products)
      .leftJoin(users, eq(products.sellerId, users.id))
      .where(sql`${products.stock} <= ${products.lowStockThreshold}`)
      .limit(8),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(12),
  ]);

  const gross = round2(num(revenueRows[0]?.gross ?? 0));
  const rawCommissionRate = Number(process.env.PLATFORM_COMMISSION_RATE ?? 2.5);
  const commissionRate =
    Number.isFinite(rawCommissionRate) && rawCommissionRate >= 0 && rawCommissionRate <= 50
      ? round2(rawCommissionRate)
      : 2.5;
  const totalOrders = Number(orderRows[0]?.n ?? 0);

  return ok({
    counts: {
      users: Number(userRows[0]?.n ?? 0),
      products: Number(productRows[0]?.n ?? 0),
      stockUnits: Number(productRows[0]?.stock ?? 0),
      orders: totalOrders,
      quotations: Number(quoteRows[0]?.n ?? 0),
      activeQuotations: Number(quoteRows[0]?.active ?? 0),
      reviews: Number(reviewRows[0]?.n ?? 0),
      avgRating: round2(num(reviewRows[0]?.avg ?? 0)),
      openTickets: Number(openTickets[0]?.n ?? 0),
      pendingVerifications: Number(pendingVerification[0]?.n ?? 0),
      pendingProducts: Number(pendingProducts[0]?.n ?? 0),
    },
    revenue: {
      gross,
      paid: round2(num(revenueRows[0]?.paid ?? 0)),
      delivered: round2(num(revenueRows[0]?.delivered ?? 0)),
      commissionRate,
      commission: round2((gross * commissionRate) / 100),
      avgOrderValue: totalOrders > 0 ? round2(gross / totalOrders) : 0,
    },
    usersByRole: roleRows.map((r) => ({ role: r.role, count: Number(r.n) })),
    ordersByStatus: statusRows.map((r) => ({ status: r.status, count: Number(r.n) })),
    categories: categoryRows.map((r) => ({ name: r.name, count: Number(r.n) })),
    monthly: monthlyRows
      .slice()
      .reverse()
      .map((r) => ({
        month: r.month,
        revenue: round2(num(r.revenue)),
        orders: Number(r.orders),
      })),
    topProducts: topProductRows.map((r) => ({
      name: r.name,
      units: Number(r.units),
      revenue: round2(num(r.revenue)),
    })),
    lowStock: lowStockRows.map((r) => ({
      id: r.product.id,
      name: r.product.name,
      sku: r.product.sku,
      stock: r.product.stock,
      threshold: r.product.lowStockThreshold,
      seller: r.seller?.businessName ?? r.seller?.name ?? "—",
    })),
    activity: activityRows,
  });
});
