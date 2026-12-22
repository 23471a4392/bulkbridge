import test from "node:test";
import assert from "node:assert/strict";
import { serializeAuditMeta } from "@/lib/audit";

test("serializeAuditMeta returns null for nullish metadata and preserves safe fields", () => {
  assert.equal(serializeAuditMeta(null), null);
  assert.equal(serializeAuditMeta(undefined), null);
  assert.equal(
    serializeAuditMeta({ orderNumber: "BB-2026-0001", total: 12500 }),
    '{"orderNumber":"BB-2026-0001","total":12500}'
  );
});

test("serializeAuditMeta recursively redacts sensitive keys and handles circular objects", () => {
  const payload: Record<string, unknown> = {
    email: "buyer@example.com",
    password: "super-secret-password",
    nested: {
      resetToken: "tok_123",
      cardNumber: "4111111111114242",
      cvv: "123",
      action: "checkout",
    },
  };
  payload.self = payload;

  const serialized = serializeAuditMeta(payload);
  assert.ok(serialized);
  assert.equal(serialized.includes("super-secret-password"), false);
  assert.equal(serialized.includes("tok_123"), false);
  assert.equal(serialized.includes("4111111111114242"), false);
  assert.ok(serialized.includes('"[REDACTED]"'));
  assert.ok(serialized.includes('"[CIRCULAR]"'));
  assert.ok(serialized.includes("buyer@example.com"));
});

test("serializeAuditMeta truncates oversized payloads cleanly within maxLength", () => {
  const serialized = serializeAuditMeta({ note: "x".repeat(500) }, 80);
  assert.ok(serialized);
  assert.equal(serialized.length, 80);
  assert.ok(serialized.endsWith("…[truncated]"));
});
