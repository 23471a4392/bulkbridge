import { z } from "zod";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { users, products, orders } from "@/db/schema";
import { ApiError, ok, parseBody, requireRole, wrap } from "@/lib/api";
import { toPublicUser, hashPassword } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { num } from "@/lib/utils";
import { GSTIN_BASIC_REGEX, normalizeGstin } from "@/lib/validators";

const VALID_ROLES = ["manufacturer", "wholesaler", "retailer", "admin"] as const;
const VALID_VERIFICATIONS = ["pending", "verified", "rejected"] as const;

const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8),
  role: z.enum(VALID_ROLES),
  businessName: z.string().min(2).optional().or(z.literal("")),
  phone: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(GSTIN_BASIC_REGEX, "GSTIN must be 15 alphanumeric characters")
    .optional()
    .or(z.literal("")),
  verificationStatus: z.enum(VALID_VERIFICATIONS).optional(),
});

export const GET = wrap(async (req) => {
  await requireRole("admin");
  const sp = req.nextUrl.searchParams;
  const role = sp.get("role");
  const verification = sp.get("verification");
  const q = sp.get("q")?.trim();
  const suspended = sp.get("suspended");

  const conditions = [];
  if (role) {
    if (!VALID_ROLES.includes(role as (typeof VALID_ROLES)[number])) {
      throw new ApiError("Invalid role filter.", 400);
    }
    conditions.push(eq(users.role, role as never));
  }
  if (verification) {
    if (!VALID_VERIFICATIONS.includes(verification as (typeof VALID_VERIFICATIONS)[number])) {
      throw new ApiError("Invalid verification status filter.", 400);
    }
    conditions.push(eq(users.verificationStatus, verification as never));
  }
  if (suspended === "true") conditions.push(eq(users.suspended, true));
  if (suspended === "false") conditions.push(eq(users.suspended, false));
  if (q) {
    const like = `%${q}%`;
    conditions.push(or(ilike(users.name, like), ilike(users.email, like), ilike(users.businessName, like), ilike(users.gstin, like))!);
  }

  const rows = await db
    .select()
    .from(users)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(users.createdAt))
    .limit(300);

  const ids = rows.map((r) => r.id);
  const sellerAgg = ids.length
    ? await db
        .select({
          id: orders.sellerId,
          n: sql<number>`count(*)::int`,
          revenue: sql<number>`coalesce(sum(${orders.total}),0)::float`,
        })
        .from(orders)
        .where(inArray(orders.sellerId, ids))
        .groupBy(orders.sellerId)
    : [];
  const productCounts = ids.length
    ? await db
        .select({ id: products.sellerId, n: sql<number>`count(*)::int` })
        .from(products)
        .where(inArray(products.sellerId, ids))
        .groupBy(products.sellerId)
    : [];
  const orderCounts = ids.length
    ? await db
        .select({
          id: orders.buyerId,
          n: sql<number>`count(*)::int`,
          spend: sql<number>`coalesce(sum(${orders.total}),0)::float`,
        })
        .from(orders)
        .where(inArray(orders.buyerId, ids))
        .groupBy(orders.buyerId)
    : [];

  return ok({
    items: rows.map((u) => {
      const pc = productCounts.find((p) => p.id === u.id);
      const oc = orderCounts.find((o) => o.id === u.id);
      const sc = sellerAgg.find((s) => s.id === u.id);
      return {
        ...toPublicUser(u),
        productCount: Number(pc?.n ?? 0),
        sellerRevenue: num(sc?.revenue ?? 0),
        orderCount: Number(oc?.n ?? 0),
        buyerSpend: num(oc?.spend ?? 0),
      };
    }),
    total: rows.length,
  });
});

export const POST = wrap(async (req) => {
  await requireRole("admin");
  const body = await parseBody(req, createSchema);
  const existing = await db.select().from(users).where(eq(users.email, body.email.toLowerCase())).limit(1);
  if (existing.length) throw new ApiError("A user with this email already exists.", 409);

  const created = await db
    .insert(users)
    .values({
      name: body.name.trim(),
      email: body.email,
      passwordHash: await hashPassword(body.password),
      role: body.role,
      businessName: body.businessName?.trim() || null,
      phone: body.phone?.trim() || null,
      city: body.city?.trim() || null,
      state: body.state?.trim() || null,
      gstin: body.gstin ? normalizeGstin(body.gstin) : null,
      verificationStatus: body.verificationStatus ?? (body.role === "retailer" ? "verified" : "pending"),
    })
    .returning();

  await notify(created[0].id, {
    type: "system",
    title: "Account created by BULKBRIDGE admin",
    message: "An administrator created your account. Please change your password after signing in.",
    link: "/account",
  });

  return ok({ user: toPublicUser(created[0]) }, 201);
});
