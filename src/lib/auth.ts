import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  createSessionToken,
  hashPassword,
  parseSessionUserId,
  toPublicUser,
  verifyPassword,
  verifySessionToken,
  type PublicUser,
  type Role,
  type SessionPayload,
} from "@/lib/auth-core";

export {
  SESSION_COOKIE,
  createSessionToken,
  hashPassword,
  parseSessionUserId,
  toPublicUser,
  verifyPassword,
  verifySessionToken,
  type PublicUser,
  type Role,
  type SessionPayload,
};

export async function setSessionCookie(token: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** Returns the authenticated user row, or null. */
export async function getCurrentUser(): Promise<PublicUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const payload = await verifySessionToken(token);
  if (!payload) return null;
  const userId = parseSessionUserId(payload.sub);
  if (!userId) return null;
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user || user.suspended) return null;
  return toPublicUser(user);
}
