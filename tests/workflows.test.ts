import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransitionOrder,
  canTransitionQuotation,
  isTerminalOrderStatus,
  isTerminalQuotationStatus,
} from "@/lib/workflows";

test("canTransitionOrder enforces valid B2B fulfillment flow for non-admins", () => {
  assert.equal(canTransitionOrder("pending", "accepted"), true);
  assert.equal(canTransitionOrder("pending", "delivered"), false);
  assert.equal(canTransitionOrder("shipped", "delivered"), true);
  assert.equal(canTransitionOrder("shipped", "cancelled"), false);
  assert.equal(canTransitionOrder("delivered", "pending"), false);
  assert.equal(canTransitionOrder("delivered", "pending", true), true);
  assert.equal(canTransitionOrder("pending", "pending", true), false);
});

test("isTerminalOrderStatus identifies terminal states", () => {
  assert.equal(isTerminalOrderStatus("delivered"), true);
  assert.equal(isTerminalOrderStatus("rejected"), true);
  assert.equal(isTerminalOrderStatus("cancelled"), true);
  assert.equal(isTerminalOrderStatus("shipped"), false);
});

test("canTransitionQuotation and isTerminalQuotationStatus enforce RFQ rules", () => {
  assert.equal(canTransitionQuotation("requested", "quoted"), true);
  assert.equal(canTransitionQuotation("requested", "accepted"), false);
  assert.equal(canTransitionQuotation("quoted", "countered"), true);
  assert.equal(canTransitionQuotation("countered", "accepted"), true);
  assert.equal(canTransitionQuotation("accepted", "rejected"), false);
  assert.equal(isTerminalQuotationStatus("accepted"), true);
  assert.equal(isTerminalQuotationStatus("countered"), false);
});
