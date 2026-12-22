export const FULFILLMENT_STEPS = [
  "pending",
  "accepted",
  "processing",
  "shipped",
  "delivered",
] as const;

const TRACKING_ID_RE = /^[A-Za-z0-9_-]{4,40}$/;

const CARRIER_TEMPLATES: Array<{ match: RegExp; build: (tracking: string) => string }> = [
  {
    match: /\bdelhivery\b/i,
    build: (tracking) => `https://www.delhivery.com/track-v2/package/${tracking}`,
  },
  {
    match: /\bblue\s*dart\b/i,
    build: (tracking) => `https://www.bluedart.com/tracking?trackNo=${tracking}`,
  },
  {
    match: /\bdhl\b/i,
    build: (tracking) => `https://www.dhl.com/in-en/home/tracking.html?tracking-id=${tracking}`,
  },
  {
    match: /\bfedex\b/i,
    build: (tracking) => `https://www.fedex.com/fedextrack/?trknbr=${tracking}`,
  },
  {
    match: /\bdtdc\b/i,
    build: (tracking) => `https://www.dtdc.in/tracking.asp?strCnno=${tracking}`,
  },
  {
    match: /\bsafexpress\b/i,
    build: (tracking) => `https://www.safexpress.com/track-shipment?waybill=${tracking}`,
  },
  {
    match: /\becom(?:\s*express)?\b/i,
    build: (tracking) => `https://ecomexpress.in/tracking/?awb_field=${tracking}`,
  },
  {
    match: /\bxpressbees\b/i,
    build: (tracking) => `https://www.xpressbees.com/shipment/tracking?awbNo=${tracking}`,
  },
];

/**
 * Builds a vetted HTTPS carrier tracking URL for known B2B logistics partners, or null when unsupported.
 */
export function carrierTrackingUrl(
  carrier: string | null | undefined,
  trackingNumber: string | null | undefined
): string | null {
  const cleanCarrier = (carrier ?? "").trim();
  const cleanTracking = (trackingNumber ?? "").trim();
  if (!cleanCarrier || !TRACKING_ID_RE.test(cleanTracking)) return null;

  const encoded = encodeURIComponent(cleanTracking);
  const template = CARRIER_TEMPLATES.find((entry) => entry.match.test(cleanCarrier));
  return template ? template.build(encoded) : null;
}

export interface OrderProgressSummary {
  stepIndex: number;
  percent: number;
  terminal: boolean;
  cancelledOrRejected: boolean;
}

/**
 * Summarizes the active fulfillment step, completion percentage, and terminal state for an order status.
 */
export function orderStepProgress(status: string): OrderProgressSummary {
  const normalized = status.trim().toLowerCase();
  if (normalized === "rejected" || normalized === "cancelled") {
    return {
      stepIndex: -1,
      percent: 0,
      terminal: true,
      cancelledOrRejected: true,
    };
  }

  const idx = FULFILLMENT_STEPS.indexOf(
    normalized as (typeof FULFILLMENT_STEPS)[number]
  );
  if (idx === -1) {
    return {
      stepIndex: 0,
      percent: 0,
      terminal: false,
      cancelledOrRejected: false,
    };
  }

  const percent = Math.round(((idx + 1) / FULFILLMENT_STEPS.length) * 100);
  return {
    stepIndex: idx,
    percent,
    terminal: normalized === "delivered",
    cancelledOrRejected: false,
  };
}
