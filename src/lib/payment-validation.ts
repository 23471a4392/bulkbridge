export type PaymentMethod = "upi" | "card" | "netbanking" | "wallet" | "credit";

export type PaymentValidationInput = {
  method: PaymentMethod;
  upiId?: string;
  cardNumber?: string;
  cardName?: string;
  cardExpiry?: string;
  cardCvv?: string;
  bank?: string;
};

export type PaymentValidationResult =
  | { ok: true; detail: string }
  | { ok: false; error: string };

const UPI_REGEX = /^[\w.\-]{2,64}@[A-Za-z]{2,20}$/;
const EXPIRY_REGEX = /^(0[1-9]|1[0-2])\/\d{2}$/;

/** Validates payment method inputs and returns a masked human-readable summary or error message. */
export function validatePaymentPayload(
  input: PaymentValidationInput,
  nowMs = Date.now()
): PaymentValidationResult {
  if (input.method === "upi") {
    const upi = (input.upiId ?? "").trim();
    if (!UPI_REGEX.test(upi)) {
      return { ok: false, error: "Enter a valid UPI ID, for example name@okbank." };
    }
    return { ok: true, detail: `UPI ${upi}` };
  }

  if (input.method === "card") {
    const digits = (input.cardNumber ?? "").replace(/\s+/g, "");
    if (!/^\d{15,16}$/.test(digits)) {
      return { ok: false, error: "Card number must be 15–16 digits." };
    }
    const cardName = (input.cardName ?? "").trim();
    if (cardName.length < 3) {
      return { ok: false, error: "Cardholder name is required." };
    }
    const expiryRaw = (input.cardExpiry ?? "").trim();
    if (!EXPIRY_REGEX.test(expiryRaw)) {
      return { ok: false, error: "Expiry must be in MM/YY format." };
    }
    const cvv = (input.cardCvv ?? "").trim();
    if (!/^\d{3,4}$/.test(cvv)) {
      return { ok: false, error: "CVV must be 3 or 4 digits." };
    }
    const [mm, yy] = expiryRaw.split("/").map(Number);
    const expiryEndOfMonth = new Date(2000 + yy, mm, 0, 23, 59, 59, 999);
    if (expiryEndOfMonth.getTime() < nowMs) {
      return { ok: false, error: "This card has expired." };
    }
    return { ok: true, detail: `Card **** **** **** ${digits.slice(-4)} · ${cardName}` };
  }

  if (input.method === "netbanking") {
    const bank = (input.bank ?? "").trim();
    if (!bank) {
      return { ok: false, error: "Select your bank to continue." };
    }
    return { ok: true, detail: `Net banking · ${bank}` };
  }

  if (input.method === "wallet") {
    return { ok: true, detail: "Wallet balance" };
  }

  return { ok: true, detail: "Trade credit (30 days)" };
}
