/**
 * Formats a compact uppercase 1–2 character avatar monogram from a person or business name.
 */
export function getInitials(name: string | null | undefined, fallback = "U"): string {
  const words = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return fallback;
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

/**
 * Selects the preferred B2B entity display label, prioritizing businessName over personal name.
 */
export function displayEntityName(
  entity: { businessName?: string | null; name?: string | null } | null | undefined,
  fallback = "Unknown Partner"
): string {
  if (!entity) return fallback;
  const business = entity.businessName?.trim();
  if (business) return business;
  const personal = entity.name?.trim();
  return personal || fallback;
}

/**
 * Masks the middle characters of a 15-character GSTIN for safer UI/summary display.
 */
export function maskGstin(gstin: string | null | undefined): string {
  const cleaned = (gstin ?? "").trim().toUpperCase();
  if (!cleaned) return "";
  if (cleaned.length <= 6) {
    return `${cleaned.slice(0, 2)}${"*".repeat(Math.max(0, cleaned.length - 2))}`;
  }
  return `${cleaned.slice(0, 4)}${"*".repeat(cleaned.length - 7)}${cleaned.slice(-3)}`;
}

/**
 * Masks middle digits of a phone number while keeping the final four digits identifiable.
 */
export function maskPhone(phone: string | null | undefined): string {
  const cleaned = (phone ?? "").trim();
  if (!cleaned) return "";
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length < 4) return "*".repeat(cleaned.length);
  const last4 = digits.slice(-4);
  const prefix =
    cleaned.startsWith("+") && digits.length > 10
      ? `+${digits.slice(0, digits.length - 10)} `
      : "";
  return `${prefix}••••••${last4}`;
}
