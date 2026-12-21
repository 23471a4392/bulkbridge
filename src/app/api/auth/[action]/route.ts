import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  clearSessionCookie,
  createSessionToken,
  hashPassword,
  setSessionCookie,
  toPublicUser,
  verifyPassword,
} from "@/lib/auth";
import { ApiError, ok, parseBody, requireUser, wrap } from "@/lib/api";
import { notify } from "@/lib/notify";
import { authRateLimiter } from "@/lib/rate-limit";
import { ref } from "@/lib/utils";
import { GSTIN_BASIC_REGEX, isSafeWebsiteUrl } from "@/lib/validators";

const registerSchema = z.object({
  name: z.string().min(2, "Full name must be at least 2 characters"),
  email: z.string().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["manufacturer", "wholesaler", "retailer"]),
  businessName: z.string().min(2, "Business name is required"),
  gstin: z
    .string()
    .regex(/^[0-9A-Z]{15}$/, "GSTIN must be 15 alphanumeric characters")
    .optional()
    .or(z.literal("")),
  phone: z.string().min(6, "Enter a valid phone number"),
  website: z.string().optional().or(z.literal("")),
  address: z.string().optional().or(z.literal("")),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State is required"),
  postalCode: z.string().optional().or(z.literal("")),
  country: z.string().optional().or(z.literal("")),
  bio: z.string().max(600).optional().or(z.literal("")),
});

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

const profileSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().min(6).optional().or(z.literal("")),
  businessName: z.string().min(2).optional().or(z.literal("")),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(GSTIN_BASIC_REGEX, "GSTIN must be 15 alphanumeric characters")
    .optional()
    .or(z.literal("")),
  website: z
    .string()
    .refine((v) => !v.trim() || isSafeWebsiteUrl(v), "Website must start with http:// or https://")
    .optional()
    .or(z.literal("")),
  bio: z.string().max(600).optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().optional(),
  avatarUrl: z.string().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8, "New password must be at least 8 characters").optional(),
  submitVerification: z.boolean().optional(),
});

function enforceAuthRateLimit(req: Request, action: string) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const clientId = forwarded || realIp || "local";
  const result = authRateLimiter.check(`${action}:${clientId}`);
  if (!result.allowed) {
    throw new ApiError("Too many requests. Please wait a minute and try again.", 429);
  }
}

async function findUserByEmail(email: string) {
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0];
}

export const POST = wrap(async (req, ctx) => {
  const { action } = await ctx.params;

  if (action === "register") {
    enforceAuthRateLimit(req, "register");
    const body = await parseBody(req, registerSchema);
    const existing = await findUserByEmail(body.email);
    if (existing) throw new ApiError("An account with this email already exists.", 409);

    const passwordHash = await hashPassword(body.password);
    const needsVerification = body.role !== "retailer";
    const created = await db
      .insert(users)
      .values({
        name: body.name,
        email: body.email,
        passwordHash,
        role: body.role,
        businessName: body.businessName,
        gstin: body.gstin || null,
        phone: body.phone,
        website: body.website || null,
        bio: body.bio || null,
        address: body.address || null,
        city: body.city,
        state: body.state,
        postalCode: body.postalCode || null,
        country: body.country || "India",
        verificationStatus: needsVerification ? "pending" : "verified",
      })
      .returning();

    const user = created[0];
    const token = await createSessionToken({
      sub: String(user.id),
      role: user.role,
      name: user.name,
      email: user.email,
    });
    await setSessionCookie(token);
    await notify(user.id, {
      type: "system",
      title: "Welcome to BULKBRIDGE",
      message: needsVerification
        ? "Your business profile is pending verification. An administrator will review your GSTIN and documents shortly."
        : "Your retailer account is active. Start sourcing from verified manufacturers.",
      link: "/account",
    });

    return ok({ user: toPublicUser(user) }, 201);
  }

  if (action === "login") {
    enforceAuthRateLimit(req, "login");
    const body = await parseBody(req, loginSchema);
    const user = await findUserByEmail(body.email);
    if (!user) throw new ApiError("Invalid email or password.", 401);
    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) throw new ApiError("Invalid email or password.", 401);
    if (user.suspended)
      throw new ApiError("This account has been suspended. Contact support.", 403);

    const token = await createSessionToken({
      sub: String(user.id),
      role: user.role,
      name: user.name,
      email: user.email,
    });
    await setSessionCookie(token);
    return ok({ user: toPublicUser(user) });
  }

  if (action === "logout") {
    await clearSessionCookie();
    return ok({ loggedOut: true });
  }

  if (action === "forgot-password") {
    enforceAuthRateLimit(req, "forgot-password");
    const schema = z.object({ email: z.string().email() });
    const body = await parseBody(req, schema);
    const user = await findUserByEmail(body.email.toLowerCase());
    if (!user) {
      // Do not leak account existence.
      return ok({ sent: true, message: "If that email exists, a reset link has been generated." });
    }
    const token = ref("RST");
    await db
      .update(users)
      .set({ resetToken: token, resetTokenExpiry: new Date(Date.now() + 3600_000) })
      .where(eq(users.id, user.id));
    return ok({
      sent: true,
      message: "Reset token generated. No email provider is configured in this environment.",
      // Exposed deliberately so the flow is testable end-to-end in development.
      resetToken: token,
      resetUrl: `/reset-password?token=${token}`,
    });
  }

  if (action === "reset-password") {
    const schema = z.object({
      token: z.string().min(4, "Reset token is required"),
      password: z.string().min(8, "Password must be at least 8 characters"),
    });
    const body = await parseBody(req, schema);
    const rows = await db
      .select()
      .from(users)
      .where(and(eq(users.resetToken, body.token)))
      .limit(1);
    const user = rows[0];
    if (!user) throw new ApiError("This reset link is invalid.", 400);
    if (!user.resetTokenExpiry || user.resetTokenExpiry.getTime() < Date.now())
      throw new ApiError("This reset link has expired. Request a new one.", 400);

    const passwordHash = await hashPassword(body.password);
    await db
      .update(users)
      .set({ passwordHash, resetToken: null, resetTokenExpiry: null, updatedAt: new Date() })
      .where(eq(users.id, user.id));
    await notify(user.id, {
      type: "system",
      title: "Password updated",
      message: "Your account password was changed successfully.",
      link: "/account",
    });
    return ok({ reset: true });
  }

  if (action === "profile") {
    const me = await requireUser();
    const body = await parseBody(req, profileSchema);

    if (body.newPassword) {
      if (!body.currentPassword) throw new ApiError("Current password is required to set a new password.", 400);
      const row = (await db.select().from(users).where(eq(users.id, me.id)).limit(1))[0];
      const valid = await verifyPassword(body.currentPassword, row.passwordHash);
      if (!valid) throw new ApiError("Current password is incorrect.", 401);
    }

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    const fields = [
      "name",
      "phone",
      "businessName",
      "gstin",
      "website",
      "bio",
      "address",
      "city",
      "state",
      "postalCode",
      "country",
      "avatarUrl",
    ] as const;
    for (const f of fields) {
      const v = body[f];
      if (typeof v === "string") patch[f] = v.trim() === "" ? null : v;
    }
    if (body.newPassword) patch.passwordHash = await hashPassword(body.newPassword);
    if (body.submitVerification) {
      patch.verificationStatus = "pending";
      patch.verificationNote = null;
    }

    const updated = await db.update(users).set(patch).where(eq(users.id, me.id)).returning();
    return ok({ user: toPublicUser(updated[0]) });
  }

  throw new ApiError(`Unknown auth action: ${action}`, 404);
});

export const GET = wrap(async (_req, ctx) => {
  const { action } = await ctx.params;
  if (action === "me") {
    const user = await requireUser();
    return ok({ user });
  }
  throw new ApiError(`Unknown auth action: ${action}`, 404);
});
