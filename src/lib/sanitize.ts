/** Escapes HTML special characters including single quotes to prevent XSS in generated documents. */
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Sanitizes a filename for Content-Disposition headers by stripping path separators and control characters. */
export function safeDownloadFilename(name: string, fallback = "download"): string {
  const cleaned = name
    .replace(/[\r\n\0]/g, "")
    .replace(/[\\/:"*?<>|]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return cleaned || fallback;
}
