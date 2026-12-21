/** Validates a post-authentication relative redirect path, blocking open redirects and control characters. */
export function safeNextPath(next?: string | null): string | null {
  if (!next) return null;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return null;
  }
  if (/[\r\n\t\0]/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/** Resolves the authenticated post-login landing path based on optional safe redirect and user role. */
export function homeForRole(role: string, next?: string | null): string {
  const safeNext = safeNextPath(next);
  if (safeNext) return safeNext;
  if (role === "admin") return "/admin";
  if (role === "manufacturer") return "/dashboard";
  return "/dashboard";
}
