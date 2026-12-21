import test from "node:test";
import assert from "node:assert/strict";
import { validatePaymentPayload } from "@/lib/payment-validation";

const NOV_2026 = Date.UTC(2026, 10, 15, 12, 0, 0);

test("validatePaymentPayload validates and formats UPI, netbanking, wallet, and credit payloads", () => {
  assert.deepEqual(validatePaymentPayload({ method: "upi", upiId: "  vendor@okicici  " }), {
    ok: true,
    detail: "UPI vendor@okicici",
  });
  assert.equal(validatePaymentPayload({ method: "upi", upiId: "invalid-upi" }).ok, false);

  assert.deepEqual(validatePaymentPayload({ method: "netbanking", bank: " HDFC Bank " }), {
    ok: true,
    detail: "Net banking · HDFC Bank",
  });
  assert.equal(validatePaymentPayload({ method: "netbanking", bank: "   " }).ok, false);

  assert.deepEqual(validatePaymentPayload({ method: "wallet" }), { ok: true, detail: "Wallet balance" });
  assert.deepEqual(validatePaymentPayload({ method: "credit" }), { ok: true, detail: "Trade credit (30 days)" });
});

test("validatePaymentPayload validates card digits, CVV, masking, and end-of-month expiry", () => {
  const valid = validatePaymentPayload(
    {
      method: "card",
      cardNumber: "4111 1111 1111 4242",
      cardName: "Rohan Mehta",
      cardExpiry: "11/26",
      cardCvv: "123",
    },
    NOV_2026
  );
  assert.deepEqual(valid, { ok: true, detail: "Card **** **** **** 4242 · Rohan Mehta" });

  const expired = validatePaymentPayload(
    {
      method: "card",
      cardNumber: "4111111111114242",
      cardName: "Rohan Mehta",
      cardExpiry: "10/26",
      cardCvv: "123",
    },
    NOV_2026
  );
  assert.deepEqual(expired, { ok: false, error: "This card has expired." });

  assert.equal(
    validatePaymentPayload(
      {
        method: "card",
        cardNumber: "1234",
        cardName: "Rohan Mehta",
        cardExpiry: "12/28",
        cardCvv: "123",
      },
      NOV_2026
    ).ok,
    false
  );
});
