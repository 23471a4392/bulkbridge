import test from "node:test";
import assert from "node:assert/strict";
import { formatDate, formatDateTime, ref, roleLabel, slugify, timeAgo } from "@/lib/utils";

test("slugify normalizes mixed case, symbols, and repeated dashes", () => {
  assert.equal(slugify("  Industrial Copper Wire (2.5mm)! "), "industrial-copper-wire-25mm");
  assert.equal(slugify("A---B___C"), "a-bc");
});

test("ref builds prefixed uppercase reference IDs", () => {
  const id = ref("BB");
  assert.match(id, /^BB-[A-Z0-9]+$/);
});

test("roleLabel maps known roles and passes unknown roles through", () => {
  assert.equal(roleLabel("manufacturer"), "Manufacturer");
  assert.equal(roleLabel("admin"), "Administrator");
  assert.equal(roleLabel("custom"), "custom");
});

test("formatDate and formatDateTime return em-dash for null or invalid inputs", () => {
  assert.equal(formatDate(null), "—");
  assert.equal(formatDate("not-a-date"), "—");
  assert.equal(formatDateTime(undefined), "—");
  assert.notEqual(formatDate("2026-01-15T10:00:00Z"), "—");
});

test("timeAgo handles invalid, future, recent, hour, and day timestamps", () => {
  assert.equal(timeAgo("invalid-date"), "—");
  assert.equal(timeAgo(new Date(Date.now() + 60_000)), "just now");
  assert.equal(timeAgo(new Date(Date.now() - 10 * 60_000)), "10m ago");
  assert.equal(timeAgo(new Date(Date.now() - 3 * 3600_000)), "3h ago");
  assert.equal(timeAgo(new Date(Date.now() - 5 * 86400_000)), "5d ago");
});
