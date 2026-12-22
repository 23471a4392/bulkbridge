const SENSITIVE_KEY_RE =
  /password|secret|token|authorization|cookie|cvv|card[-_]?number|api[-_]?key|hash/i;

const DEFAULT_MAX_LENGTH = 2000;
const MAX_DEPTH = 5;

function redactValue(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (value instanceof Error) {
    return { name: value.name, message: value.message };
  }
  if (depth >= MAX_DEPTH) {
    return "[MAX_DEPTH]";
  }
  if (typeof value !== "object") {
    return String(value);
  }
  if (seen.has(value)) {
    return "[CIRCULAR]";
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1, seen));
  }

  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY_RE.test(key)
      ? "[REDACTED]"
      : redactValue(entry, depth + 1, seen);
  }
  return out;
}

/**
 * Redacts sensitive keys and bounds serialized JSON metadata length for audit logs.
 */
export function serializeAuditMeta(
  meta: unknown,
  maxLength = DEFAULT_MAX_LENGTH
): string | null {
  if (meta === undefined || meta === null) return null;
  const sanitized = redactValue(meta, 0, new WeakSet());
  const json = JSON.stringify(sanitized);
  if (json === undefined) return null;
  const limit = Math.max(32, maxLength);
  if (json.length <= limit) return json;
  const suffix = "…[truncated]";
  return `${json.slice(0, Math.max(0, limit - suffix.length))}${suffix}`;
}
