import { gstForLine, round2, shippingCostFor } from "@/lib/utils";

export type OrderLineCalcInput = {
  unitPrice: number;
  quantity: number;
  gstRate: number;
};

export function computeOrderLineTotal(line: OrderLineCalcInput): number {
  const { taxable, gst } = gstForLine(line.unitPrice, line.quantity, line.gstRate);
  return round2(taxable + gst);
}

export function computeOrderTotals(
  lines: OrderLineCalcInput[],
  options?: { discount?: number; shippingOverride?: number }
): {
  subtotal: number;
  gst: number;
  shipping: number;
  discount: number;
  total: number;
  units: number;
} {
  let subtotal = 0;
  let gst = 0;
  let units = 0;

  for (const line of lines) {
    const qty = Number.isFinite(line.quantity) && line.quantity > 0 ? line.quantity : 0;
    const { taxable, gst: lineGst } = gstForLine(line.unitPrice, qty, line.gstRate);
    subtotal += taxable;
    gst += lineGst;
    units += qty;
  }

  subtotal = round2(subtotal);
  gst = round2(gst);

  const rawShipping = options?.shippingOverride ?? shippingCostFor(subtotal, units);
  const shipping = Number.isFinite(rawShipping) && rawShipping > 0 ? round2(rawShipping) : 0;

  const gross = round2(subtotal + gst + shipping);
  const rawDiscount = options?.discount ?? 0;
  const clampedDiscount =
    Number.isFinite(rawDiscount) && rawDiscount > 0 ? Math.min(gross, round2(rawDiscount)) : 0;

  const total = round2(Math.max(0, gross - clampedDiscount));
  return { subtotal, gst, shipping, discount: clampedDiscount, total, units };
}

/** Formats a sequential marketplace order reference number for a given year and sequence index. */
export function formatOrderNumber(year: number, lastSequenceId: number): string {
  const safeYear = Number.isInteger(year) && year >= 2000 ? year : new Date().getFullYear();
  const next = Number.isFinite(lastSequenceId) && lastSequenceId >= 0 ? Math.trunc(lastSequenceId) + 1 : 1;
  return `BB-${safeYear}-${String(10000 + next)}`;
}
