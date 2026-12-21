import test from "node:test";
import assert from "node:assert/strict";
import { groupCartLinesBySeller } from "@/lib/cart-grouping";

test("groupCartLinesBySeller groups lines per supplier, computes freight, and flags blocked sellers", () => {
  const { sellerGroups, totals } = groupCartLinesBySeller([
    {
      id: 1,
      quantity: 10,
      seller: { id: 100, name: "Alice", businessName: "Nextron Works", verified: true },
      taxable: 5000,
      gst: 900,
      lineTotal: 5900,
      issues: [],
    },
    {
      id: 2,
      quantity: 20,
      seller: { id: 100, name: "Alice", businessName: "Nextron Works", verified: true },
      taxable: 10000,
      gst: 1800,
      lineTotal: 11800,
      issues: ["Minimum order quantity is 25 pcs"],
    },
    {
      id: 3,
      quantity: 5,
      seller: { id: 200, name: "Bob", businessName: null, verified: true },
      taxable: 300000,
      gst: 54000,
      lineTotal: 354000,
      issues: [],
    },
  ]);

  assert.equal(sellerGroups.length, 2);
  const nextron = sellerGroups.find((g) => g.sellerId === 100)!;
  const bob = sellerGroups.find((g) => g.sellerId === 200)!;

  assert.equal(nextron.sellerName, "Nextron Works");
  assert.equal(nextron.blocked, true);
  assert.equal(nextron.subtotal, 15000);
  assert.equal(nextron.shipping, 495);

  assert.equal(bob.sellerName, "Bob");
  assert.equal(bob.blocked, false);
  assert.equal(bob.shipping, 0);

  assert.equal(totals.units, 35);
  assert.equal(totals.subtotal, 315000);
  assert.equal(totals.gst, 56700);
  assert.equal(totals.shipping, 495);
  assert.equal(totals.total, 372195);
});

test("groupCartLinesBySeller returns zero totals for empty cart", () => {
  const res = groupCartLinesBySeller([]);
  assert.deepEqual(res.sellerGroups, []);
  assert.deepEqual(res.totals, { subtotal: 0, gst: 0, shipping: 0, total: 0, units: 0 });
});
