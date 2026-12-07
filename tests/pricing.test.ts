import test from "node:test";
import assert from "node:assert/strict";
import { effectivePrice, gstForLine, shippingCostFor } from "@/lib/utils";

test("gstForLine computes taxable amount and GST cleanly and clamps invalid inputs", () => {
  assert.deepEqual(gstForLine(250, 4, 18), { taxable: 1000, gst: 180 });
  assert.deepEqual(gstForLine(99.99, 3, 12), { taxable: 299.97, gst: 36 });
  assert.deepEqual(gstForLine(-50, 2, 18), { taxable: 0, gst: 0 });
  assert.deepEqual(gstForLine(100, 2, 150), { taxable: 200, gst: 200 });
});

test("effectivePrice picks highest qualifying tier regardless of input order", () => {
  const tiers = [
    { minQty: 100, price: "82.5" },
    { minQty: 25, price: 90 },
    { minQty: 0, price: 10 },
    { minQty: 50, price: -5 },
  ];
  assert.equal(effectivePrice(100, 10, tiers), 100);
  assert.equal(effectivePrice(100, 25, tiers), 90);
  assert.equal(effectivePrice(100, 150, tiers), 82.5);
  assert.equal(effectivePrice(100, -5, tiers), 100);
});

test("shippingCostFor grants free freight above 250000 and clamps negative units", () => {
  assert.equal(shippingCostFor(0, 100), 0);
  assert.equal(shippingCostFor(250000, 300), 0);
  assert.equal(shippingCostFor(10000, -20), 450);
  assert.equal(shippingCostFor(10000, 100), 600);
  assert.equal(shippingCostFor(10000, 900), 1200);
});
