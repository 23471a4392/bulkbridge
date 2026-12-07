import test from "node:test";
import assert from "node:assert/strict";
import {
  isSafeHttpOrRelativeUrl,
  isSafeWebsiteUrl,
  isValidGstin,
  normalizeGstin,
  parseBoundedIntParam,
  parseFiniteNumberParam,
  parsePositiveIntParam,
} from "@/lib/validators";

test("normalizeGstin and isValidGstin validate 15-char uppercase alphanumeric GSTINs", () => {
  assert.equal(normalizeGstin(" 27aabce1234f1z5 "), "27AABCE1234F1Z5");
  assert.equal(isValidGstin("27aabce1234f1z5"), true);
  assert.equal(isValidGstin("bad-gstin"), false);
  assert.equal(isValidGstin(""), false);
});

test("URL validators reject javascript:, data:, and protocol-relative open redirects", () => {
  assert.equal(isSafeHttpOrRelativeUrl("https://bulkbridge.io/img.png"), true);
  assert.equal(isSafeHttpOrRelativeUrl("/uploads/item.png"), true);
  assert.equal(isSafeHttpOrRelativeUrl("//evil.example.com"), false);
  assert.equal(isSafeHttpOrRelativeUrl("javascript:alert(1)"), false);
  assert.equal(isSafeWebsiteUrl("https://nextron.in"), true);
  assert.equal(isSafeWebsiteUrl("/relative"), false);
});

test("query param parsers handle malformed strings without returning NaN", () => {
  assert.equal(parsePositiveIntParam("12"), 12);
  assert.equal(parsePositiveIntParam("abc"), null);
  assert.equal(parsePositiveIntParam("-3"), null);
  assert.equal(parsePositiveIntParam("3.5"), null);

  assert.equal(parseBoundedIntParam("abc", 1, 1, 48), 1);
  assert.equal(parseBoundedIntParam("100", 12, 1, 48), 48);
  assert.equal(parseBoundedIntParam("-5", 1, 1, 48), 1);
  assert.equal(parseBoundedIntParam("24", 12, 1, 48), 24);

  assert.equal(parseFiniteNumberParam("199.5"), 199.5);
  assert.equal(parseFiniteNumberParam("  "), null);
  assert.equal(parseFiniteNumberParam("NaN"), null);
});
