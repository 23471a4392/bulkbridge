import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import type { users } from "@/db/schema";

export const SESSION_COOKIE = "bb_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

const SECRET =
  process.env.JWT_SECRET ?? "bulkbridge-dev-secret-change-me-in-production-2026";
const key = new TextEncoder().encode(SECRET);

export type Role = "manufacturer" | "wholesaler" | "retailer" | "admin";

export type SessionPayload = {
  sub: string;
  role: string;
  name: string;
  email: string;
};

export type PublicUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  businessName: string | null;
  gstin: string | null;
  phone: string | null;
  website: string | null;
  bio: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postalCode: string | null;
  avatarUrl: string | null;
  verificationStatus: string;
  verificationNote: string | null;
  suspended: boolean;
  createdAt: Date;
};

export async function hashPassword(plain: string) {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

export async function createSessionToken(payload: SessionPayload) {
  return new SignJWT({ role: payload.role, name: payload.name, email: payload.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.sub))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key);
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, key);
    if (!payload.sub) return null;
    return {
      sub: String(payload.sub),
      role: String(payload.role ?? ""),
      name: String(payload.name ?? ""),
      email: String(payload.email ?? ""),
    };
  } catch {
    return null;
  }
}

/** Validates that a JWT subject claim represents a positive integer user ID. */
export function parseSessionUserId(sub: string | undefined | null): number | null {
  if (!sub) return null;
  const trimmed = sub.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

export function toPublicUser(u: typeof users.$inferSelect): PublicUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    businessName: u.businessName,
    gstin: u.gstin,
    phone: u.phone,
    website: u.website,
    bio: u.bio,
    address: u.address,
    city: u.city,
    state: u.state,
    country: u.country,
    postalCode: u.postalCode,
    avatarUrl: u.avatarUrl,
    verificationStatus: u.verificationStatus,
    verificationNote: u.verificationNote,
    suspended: u.suspended,
    createdAt: u.createdAt,
  };
}
