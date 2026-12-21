import { round2, shippingCostFor } from "@/lib/utils";

export type GroupableCartLine = {
  id: number;
  quantity: number;
  seller: { id: number; name: string; businessName: string | null; verified: boolean };
  taxable: number;
  gst: number;
  lineTotal: number;
  issues: string[];
};

export type CartSellerGroup<L extends GroupableCartLine> = {
  sellerId: number;
  sellerName: string;
  lines: L[];
  subtotal: number;
  gst: number;
  shipping: number;
  total: number;
  blocked: boolean;
};

/** Groups cart lines by supplier and computes per-supplier freight and aggregate totals. */
export function groupCartLinesBySeller<L extends GroupableCartLine>(lines: L[]) {
  const groups = new Map<number, CartSellerGroup<L>>();

  for (const line of lines) {
    const g = groups.get(line.seller.id) ?? {
      sellerId: line.seller.id,
      sellerName: line.seller.businessName ?? line.seller.name,
      lines: [],
      subtotal: 0,
      gst: 0,
      shipping: 0,
      total: 0,
      blocked: false,
    };
    g.lines.push(line);
    g.subtotal = round2(g.subtotal + line.taxable);
    g.gst = round2(g.gst + line.gst);
    if (line.issues.length) g.blocked = true;
    groups.set(line.seller.id, g);
  }

  const sellerGroups = Array.from(groups.values()).map((g) => {
    const units = g.lines.reduce((s, l) => s + l.quantity, 0);
    g.shipping = shippingCostFor(g.subtotal, units);
    g.total = round2(g.subtotal + g.gst + g.shipping);
    return g;
  });

  const totals = {
    subtotal: round2(sellerGroups.reduce((s, g) => s + g.subtotal, 0)),
    gst: round2(sellerGroups.reduce((s, g) => s + g.gst, 0)),
    shipping: round2(sellerGroups.reduce((s, g) => s + g.shipping, 0)),
    total: round2(sellerGroups.reduce((s, g) => s + g.total, 0)),
    units: lines.reduce((s, l) => s + l.quantity, 0),
  };

  return { sellerGroups, totals };
}
