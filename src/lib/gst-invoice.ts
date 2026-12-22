import { round2 } from "@/lib/utils";
import { normalizeGstin } from "@/lib/validators";

export type GstTaxSplit = {
  mode: "IGST" | "CGST_SGST";
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
};

/** Extracts the two-digit Indian state code prefix from a GSTIN if valid. */
export function extractStateCodeFromGstin(gstin: string | null | undefined): string | null {
  const normalized = normalizeGstin(gstin);
  const match = /^([0-9]{2})[0-9A-Z]{13}$/.exec(normalized);
  return match ? match[1] : null;
}

/** Determines whether a B2B trade is interstate based on GSTIN state prefixes or shipping/seller states. */
export function isInterstateSupply(input: {
  sellerGstin?: string | null;
  buyerGstin?: string | null;
  sellerState?: string | null;
  buyerState?: string | null;
}): boolean {
  const sellerCode = extractStateCodeFromGstin(input.sellerGstin);
  const buyerCode = extractStateCodeFromGstin(input.buyerGstin);
  if (sellerCode && buyerCode) {
    return sellerCode !== buyerCode;
  }
  const sState = (input.sellerState ?? "").trim().toLowerCase();
  const bState = (input.buyerState ?? "").trim().toLowerCase();
  if (sState && bState) {
    return sState !== bState;
  }
  return false;
}

/** Splits GST into exact IGST (interstate) or balanced CGST + SGST halves without rounding drift. */
export function computeGstTaxSplit(gstAmount: number, interstate: boolean): GstTaxSplit {
  const safeTax = Number.isFinite(gstAmount) && gstAmount > 0 ? round2(gstAmount) : 0;
  if (interstate) {
    return {
      mode: "IGST",
      cgst: 0,
      sgst: 0,
      igst: safeTax,
      totalTax: safeTax,
    };
  }
  const cgst = round2(safeTax / 2);
  const sgst = round2(safeTax - cgst);
  return {
    mode: "CGST_SGST",
    cgst,
    sgst,
    igst: 0,
    totalTax: safeTax,
  };
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n] ?? "";
  const tensWord = TENS[Math.floor(n / 10)] ?? "";
  const rem = n % 10;
  return rem ? `${tensWord} ${ONES[rem]}` : tensWord;
}

function intToIndianWords(num: number): string {
  if (num === 0) return "Zero";
  const parts: string[] = [];
  let rem = num;

  const crores = Math.floor(rem / 10_000_000);
  if (crores > 0) {
    parts.push(`${intToIndianWords(crores)} Crore`);
    rem %= 10_000_000;
  }
  const lakhs = Math.floor(rem / 100_000);
  if (lakhs > 0) {
    parts.push(`${twoDigitsToWords(lakhs)} Lakh`);
    rem %= 100_000;
  }
  const thousands = Math.floor(rem / 1000);
  if (thousands > 0) {
    parts.push(`${twoDigitsToWords(thousands)} Thousand`);
    rem %= 1000;
  }
  const hundreds = Math.floor(rem / 100);
  if (hundreds > 0) {
    parts.push(`${ONES[hundreds]} Hundred`);
    rem %= 100;
  }
  if (rem > 0) {
    parts.push(twoDigitsToWords(rem));
  }
  return parts.join(" ").trim();
}

/** Converts an INR currency amount into formal invoice wording (Rupees ... and Paise ... Only). */
export function amountInWordsInr(amount: number): string {
  const safe = Number.isFinite(amount) && amount > 0 ? round2(amount) : 0;
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);
  const rupeePart = `${intToIndianWords(rupees)} Rupee${rupees === 1 ? "" : "s"}`;
  if (paise > 0) {
    return `${rupeePart} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `${rupeePart} Only`;
}
