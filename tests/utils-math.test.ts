import test from "node:test";
import assert from "node:assert/strict";
import { money, num, round2 } from "@/lib/utils";

test("round2 rounds half-up consistently to two decimal places", () => {
  assert.equal(round2(10.005), 10.01);
  assert.equal(round2(10.004), 10);
  assert.equal(round2(123.456), 123.46);
  assert.equal(round2(-1.235), -1.23);
});

test("num parses valid numeric strings and numbers with fallback", () => {
  assert.equal(num("42.5"), 42.5);
  assert.equal(num(100), 100);
  assert.equal(num("not-a-number", 7), 7);
  assert.equal(num(undefined, 9), 9);
  assert.equal(num(Number.NaN, 3), 3);
});

test("money formats INR amounts with Indian grouping and fallback for invalid values", () => {
  assert.match(money(150000), /1,50,000/);
  assert.match(money("2450.5"), /2,450\.5/);
  assert.match(money(null), /0/);
  assert.match(money("invalid"), /0/);
});
