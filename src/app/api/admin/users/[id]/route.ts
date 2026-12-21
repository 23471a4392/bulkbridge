import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { users, products, orders } from "@/db/schema";
import { ApiError, ok, paramId, parseBody, requireRole, wrap } from "@/lib/api";
import { toPublicUser } from "@/lib/auth";
import { logAudit, notify } from "@/lib/notify";
import { GSTIN_BASIC_REGEX, normalizeGstin } from "@/lib/validators";

const schema = z.object({
  action: z
    .enum(["verify", "reject", "suspend", "reinstate", "update", "delete"])
    .optional(),
  role: z.enum(["manufacturer", "wholesaler", "retailer", "admin"]).optional(),
  verificationStatus: z.enum(["pending", "verified", "rejected"]).optional(),
  verificationNote: z.string().max(400).optional(),
  name: z.string().min(2).optional(),
  businessName: z.string().optional(),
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
  email: z.string().trim().email().toLowerCase().optional(),
});

export const PATCH = wrap(async (req, ctx) => {
  const id = await paramId(ctx);
  const me = await requireRole("admin");
  const body = await parseBody(req, schema);

  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user) throw new ApiError("User not found.", 404);

  if (body.action === "delete") {
    if (user.id === me.id) throw new ApiError("You cannot delete your own administrator account.", 400);
    await db.delete(users).where(eq(users.id, id));
    await logAudit({ actorId: me.id, action: "delete_user", entity: "user", entityId: id });
    return ok({ deleted: id });
  }

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  let notification: { title: string; message: string } | null = null;

  switch (body.action) {
    case "verify":
      patch.verificationStatus = "verified";
      patch.verificationNote = body.verificationNote ?? "GSTIN and business documents verified.";
      notification = {
        title: "Business verified",
        message: "Your business has been verified. All marketplace capabilities are now unlocked.",
      };
      break;
    case "reject":
      if (!body.verificationNote?.trim())
        throw new ApiError("Provide a reason when rejecting a verification.", 422);
      patch.verificationStatus = "rejected";
      patch.verificationNote = body.verificationNote;
      notification = {
        title: "Verification rejected",
        message: body.verificationNote,
      };
      break;
    case "suspend":
      if (user.id === me.id) throw new ApiError("You cannot suspend your own account.", 400);
      patch.suspended = true;
      notification = {
        title: "Account suspended",
        message: body.verificationNote ?? "Your account was suspended by the platform administrator.",
      };
      break;
    case "reinstate":
      patch.suspended = false;
      notification = { title: "Account reinstated", message: "Your account access has been restored." };
      break;
    default:
      break;
  }

  for (const field of ["name", "businessName", "phone", "city", "state", "email"] as const) {
    if (typeof body[field] === "string") patch[field] = (body[field] as string).trim() || null;
  }
  if (typeof body.gstin === "string") {
    patch.gstin = body.gstin.trim() ? normalizeGstin(body.gstin) : null;
  }
  if (typeof body.email === "string" && body.email !== user.email) {
    const dup = await db.select({ id: users.id }).from(users).where(eq(users.email, body.email)).limit(1);
    if (dup.length) throw new ApiError("Another user already uses this email address.", 409);
  }
  if (body.role) {
    if (user.id === me.id && body.role !== "admin")
      throw new ApiError("You cannot remove your own administrator role.", 400);
    patch.role = body.role;
  }
  if (body.verificationStatus) patch.verificationStatus = body.verificationStatus;

  const [updated] = await db.update(users).set(patch).where(eq(users.id, id)).returning();

  if (notification) {
    await notify(id, { type: "system", title: notification.title, message: notification.message, link: "/account" });
  }
  await logAudit({
    actorId: me.id,
    action: body.action ?? "update_user",
    entity: "user",
    entityId: id,
    meta: { email: user.email, patch: Object.keys(patch) },
  });

  return ok({ user: toPublicUser(updated) });
});

export const DELETE = wrap(async (_req, ctx) => {
  const id = await paramId(ctx);
  const me = await requireRole("admin");
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user) throw new ApiError("User not found.", 404);
  if (user.id === me.id) throw new ApiError("You cannot delete your own account here.", 400);
  const [pc, oc] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(products).where(eq(products.sellerId, id)),
    db.select({ n: sql<number>`count(*)::int` }).from(orders).where(eq(orders.buyerId, id)),
  ]);
  if (Number(pc[0]?.n ?? 0) > 0 || Number(oc[0]?.n ?? 0) > 0) {
    await db.update(users).set({ suspended: true }).where(eq(users.id, id));
    return ok({ suspendedInstead: true, reason: "User has transactional history — suspended instead of deleted." });
  }
  await db.delete(users).where(eq(users.id, id));
  await logAudit({ actorId: me.id, action: "delete_user", entity: "user", entityId: id });
  return ok({ deleted: id });
});
