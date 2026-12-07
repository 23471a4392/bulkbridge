export type OrderStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export type QuotationStatus =
  | "requested"
  | "quoted"
  | "countered"
  | "accepted"
  | "rejected"
  | "cancelled";

const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["accepted", "rejected", "cancelled"],
  accepted: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  rejected: [],
  cancelled: [],
};

const QUOTATION_TRANSITIONS: Record<QuotationStatus, readonly QuotationStatus[]> = {
  requested: ["quoted", "rejected", "cancelled"],
  quoted: ["countered", "accepted", "rejected", "cancelled"],
  countered: ["quoted", "accepted", "rejected", "cancelled"],
  accepted: [],
  rejected: [],
  cancelled: [],
};

export function isTerminalOrderStatus(status: string): boolean {
  return status === "delivered" || status === "rejected" || status === "cancelled";
}

export function canTransitionOrder(from: string, to: string, isAdmin = false): boolean {
  if (from === to) return false;
  if (isAdmin) return true;
  const allowed = ORDER_TRANSITIONS[from as OrderStatus];
  return Boolean(allowed && allowed.includes(to as OrderStatus));
}

export function isTerminalQuotationStatus(status: string): boolean {
  return status === "accepted" || status === "rejected" || status === "cancelled";
}

export function canTransitionQuotation(from: string, to: string): boolean {
  if (from === to) return false;
  const allowed = QUOTATION_TRANSITIONS[from as QuotationStatus];
  return Boolean(allowed && allowed.includes(to as QuotationStatus));
}
