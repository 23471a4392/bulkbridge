import test from "node:test";
import assert from "node:assert/strict";
import { computeOrderLineTotal, computeOrderTotals, formatOrderNumber } from "@/lib/order-calc";

test("computeOrderLineTotal calculates taxable amount plus GST", () => {
  assert.equal(computeOrderLineTotal({ unitPrice: 500, quantity: 10, gstRate: 18 }), 5900);
  assert.equal(computeOrderLineTotal({ unitPrice: 120, quantity: 5, gstRate: 0 }), 600);
});

test("computeOrderTotals sums lines, applies freight, and clamps excessive discounts", () => {
  const result = computeOrderTotals(
    [
      { unitPrice: 1000, quantity: 5, gstRate: 18 },
      { unitPrice: 200, quantity: 10, gstRate: 12 },
    ],
    { discount: 500 }
  );
  assert.equal(result.subtotal, 7000);
  assert.equal(result.gst, 1140);
  assert.equal(result.units, 15);
  assert.equal(result.shipping, 472.5);
  assert.equal(result.discount, 500);
  assert.equal(result.total, 8112.5);
});

test("computeOrderTotals clamps discount so order total never goes negative", () => {
  const result = computeOrderTotals([{ unitPrice: 100, quantity: 2, gstRate: 18 }], {
    discount: 99999,
    shippingOverride: 0,
  });
  assert.equal(result.total, 0);
  assert.equal(result.discount, 236);
});

test("formatOrderNumber formats monotonic yearly order codes safely", () => {
  assert.equal(formatOrderNumber(2026, 0), "BB-2026-10001");
  assert.equal(formatOrderNumber(2026, 42), "BB-2026-10043");
  assert.equal(formatOrderNumber(2026, -5), "BB-2026-10001");
});
