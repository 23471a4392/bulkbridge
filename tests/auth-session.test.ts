import test from "node:test";
import assert from "node:assert/strict";
import {
  createSessionToken,
  hashPassword,
  parseSessionUserId,
  toPublicUser,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth-core";

test("hashPassword and verifyPassword validate matching and non-matching credentials", async () => {
  const hash = await hashPassword("BulkBridge#2026");
  assert.notEqual(hash, "BulkBridge#2026");
  assert.equal(await verifyPassword("BulkBridge#2026", hash), true);
  assert.equal(await verifyPassword("WrongPassword", hash), false);
});

test("createSessionToken and verifySessionToken round-trip claims and reject tampered tokens", async () => {
  const token = await createSessionToken({
    sub: "42",
    role: "wholesaler",
    name: "Asha Traders",
    email: "asha@example.com",
  });

  const verified = await verifySessionToken(token);
  assert.deepEqual(verified, {
    sub: "42",
    role: "wholesaler",
    name: "Asha Traders",
    email: "asha@example.com",
  });

  const parts = token.split(".");
  assert.equal(parts.length, 3);
  const tampered = `${parts[0]}.${parts[1]}.invalid_signature`;
  assert.equal(await verifySessionToken(tampered), null);
  assert.equal(await verifySessionToken(""), null);
});

test("parseSessionUserId accepts positive integers and rejects malformed subject claims", () => {
  assert.equal(parseSessionUserId("42"), 42);
  assert.equal(parseSessionUserId(" 9 "), 9);
  assert.equal(parseSessionUserId("0"), null);
  assert.equal(parseSessionUserId("-5"), null);
  assert.equal(parseSessionUserId("12.3"), null);
  assert.equal(parseSessionUserId("not-an-id"), null);
  assert.equal(parseSessionUserId(""), null);
  assert.equal(parseSessionUserId(null), null);
});

test("toPublicUser removes passwordHash and password reset secrets", () => {
  const createdAt = new Date("2026-01-15T10:00:00.000Z");
  const publicUser = toPublicUser({
    id: 7,
    name: "Meera",
    email: "meera@example.com",
    passwordHash: "$2a$10$secretHash",
    role: "retailer",
    businessName: "MeeraMart",
    gstin: "27ABCDE1234F1Z5",
    phone: "9876543210",
    website: "https://meeramart.example.com",
    bio: "Wholesale retail chain",
    address: "MG Road",
    city: "Pune",
    state: "Maharashtra",
    country: "India",
    postalCode: "411001",
    avatarUrl: null,
    verificationStatus: "verified",
    verificationNote: null,
    suspended: false,
    resetToken: "secret-reset-token",
    resetTokenExpiry: new Date("2026-01-16T10:00:00.000Z"),
    createdAt,
    updatedAt: createdAt,
  });

  assert.equal(publicUser.id, 7);
  assert.equal(publicUser.email, "meera@example.com");
  assert.equal("passwordHash" in publicUser, false);
  assert.equal("resetToken" in publicUser, false);
  assert.equal("resetTokenExpiry" in publicUser, false);
});
