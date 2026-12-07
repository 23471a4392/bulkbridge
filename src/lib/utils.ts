export const APP_NAME = "BULKBRIDGE";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function money(value: number | string | null | undefined, currency = "INR") {
  const n = typeof value === "string" ? parseFloat(value) : (value ?? 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(n) ? n : 0);
}

export function num(value: unknown, fallback = 0): number {
  const n = typeof value === "string" ? parseFloat(value) : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80);
}

export function ref(prefix: string) {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${stamp}${rand}`;
}

export function roleLabel(role: string) {
  const map: Record<string, string> = {
    manufacturer: "Manufacturer",
    wholesaler: "Wholesaler",
    retailer: "Retailer",
    admin: "Administrator",
  };
  return map[role] ?? role;
}

export const ORDER_FLOW = [
  "pending",
  "accepted",
  "processing",
  "shipped",
  "delivered",
] as const;

export function gstForLine(price: number, qty: number, rate: number) {
  const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
  const safeQty = Number.isFinite(qty) && qty > 0 ? qty : 0;
  const safeRate = Number.isFinite(rate) ? Math.min(100, Math.max(0, rate)) : 0;
  const taxable = round2(safePrice * safeQty);
  return { taxable, gst: round2((taxable * safeRate) / 100) };
}

/** Tiered bulk pricing — returns best unit price for a given quantity. */
export function effectivePrice(
  basePrice: number,
  qty: number,
  tiers: Array<{ minQty: number; price: string | number }> = []
) {
  const safeBase = Number.isFinite(basePrice) && basePrice > 0 ? basePrice : 0;
  const safeQty = Number.isFinite(qty) && qty > 0 ? qty : 0;
  let price = safeBase;
  const sorted = [...tiers]
    .map((t) => ({ minQty: Number(t.minQty), price: Number(t.price) }))
    .filter((t) => Number.isFinite(t.minQty) && t.minQty > 0 && Number.isFinite(t.price) && t.price > 0)
    .sort((a, b) => a.minQty - b.minQty);
  for (const t of sorted) {
    if (safeQty >= t.minQty) price = t.price;
  }
  return round2(price);
}

export function shippingCostFor(subtotal: number, weightUnits: number) {
  const safeSubtotal = Number.isFinite(subtotal) ? subtotal : 0;
  const safeUnits = Number.isFinite(weightUnits) && weightUnits > 0 ? weightUnits : 0;
  if (safeSubtotal <= 0) return 0;
  if (safeSubtotal >= 250000) return 0;
  return round2(450 + Math.min(safeUnits, 500) * 1.5);
}

export function timeAgo(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = new Date(value).getTime();
  if (Number.isNaN(d)) return "—";
  const diff = Date.now() - d;
  if (diff < 60000) return "just now";
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
}
