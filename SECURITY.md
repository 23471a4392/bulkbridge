# Security Policy & Controls

BulkBridge implements defense-in-depth protections across authentication, session cookies, input validation, file uploads, HTML/CSV exports, and HTTP response headers.

## Implemented Controls

- **Password Storage & Sessions (`src/lib/auth.ts`, `src/lib/auth-core.ts`):**
  - Passwords are hashed using `bcryptjs`.
  - Sessions are issued as HTTP-only HS256 JWT cookies via `jose` and validated via `parseSessionUserId`.
  - Suspended accounts (`users.suspended`) are blocked across authenticated endpoints and cart/catalogue views.
  - Sensitive credential columns (`passwordHash`, `resetToken`, `resetTokenExpiry`) are stripped via `toPublicUser`.
- **Rate Limiting (`src/lib/rate-limit.ts`):**
  - `SlidingWindowRateLimiter` (`authRateLimiter`: 30 requests per 60-second window, bounded key map) mitigates authentication brute-force attempts.
- **HTTP Security Headers (`next.config.ts`):**
  - Global headers set `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **Upload Verification (`src/lib/upload-guard.ts`):**
  - Restricts image uploads (`validateImagePayload`) to allowed MIME types (`image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/avif`), 2 MB size cap (`MAX_IMAGE_BYTES`), binary magic-byte header matching (`matchesImageSignature`), and sanitized filenames.
- **Output Escaping, Redirects & Export Safety:**
  - `src/lib/sanitize.ts`: Escapes HTML characters (`escapeHtml`) on generated invoice HTML and sanitizes `Content-Disposition` filenames (`safeDownloadFilename`).
  - `src/lib/csv-export.ts`: Quotes RFC 4180 cells and prefixes spreadsheet formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) to neutralize CSV formula injection.
  - `src/lib/safe-redirect.ts` & `src/lib/validators.ts`: Blocks open redirects (`//...`, `javascript:`, `data:`) and restricts carrier tracking links (`src/lib/order-timeline.ts`) to vetted HTTPS templates.
- **Audit Log Redaction (`src/lib/audit.ts`, `src/lib/notify.ts`):**
  - `serializeAuditMeta` recursively redacts sensitive keys (`password`, `secret`, `token`, `authorization`, `cookie`, `cvv`, `cardNumber`, `apiKey`, `hash`), prevents circular serialization errors, and bounds payload length.

## Reporting a Vulnerability

If you discover a security issue in BulkBridge:

1. Do not open a public GitHub issue with exploit details or sensitive tokens.
2. Contact the repository maintainers privately with steps to reproduce and affected endpoints or components.
3. Replace default development secrets (`JWT_SECRET`, database credentials) before deploying to staging or production.
