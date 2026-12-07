export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const GSTIN_BASIC_REGEX = /^[0-9A-Z]{15}$/;
export const POSTAL_CODE_REGEX = /^[0-9]{6}$/;

/** Normalizes and validates an Indian GSTIN (15 uppercase alphanumeric chars). */
export function normalizeGstin(value: string | null | undefined): string {
  return (value ?? "").trim().toUpperCase();
}

export function isValidGstin(value: string | null | undefined): boolean {
  const normalized = normalizeGstin(value);
  return GSTIN_BASIC_REGEX.test(normalized);
}

/** Accepts http:, https:, or app-relative paths (/...) while rejecting javascript:/data:/protocol-relative URLs. */
export function isSafeHttpOrRelativeUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//") && !trimmed.startsWith("/\\");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Checks that a string is an http:// or https:// website URL. */
export function isSafeWebsiteUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Parses a positive integer from query string values, returning null if invalid or <= 0. */
export function parsePositiveIntParam(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw.trim());
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

/** Parses a bounded integer (useful for page & limit query params without NaN). */
export function parseBoundedIntParam(
  raw: string | null | undefined,
  fallback: number,
  min: number,
  max: number
): number {
  if (!raw) return fallback;
  const n = Number(raw.trim());
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

/** Parses a finite numeric query param, returning null if blank or NaN. */
export function parseFiniteNumberParam(raw: string | null | undefined): number | null {
  if (!raw || !raw.trim()) return null;
  const n = Number(raw.trim());
  return Number.isFinite(n) ? n : null;
}
