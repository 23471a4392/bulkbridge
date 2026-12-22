# Architecture Overview

BulkBridge is a unified Next.js App Router full-stack application combining React 19 UI routes, REST Route Handlers under `src/app/api/`, and a Drizzle ORM relational data layer stored in PostgreSQL (with in-memory/local `PGlite` support for offline test suites and configured local mode).

## Layering & Directory Layout

```text
src/
├── instrumentation.ts         # Boot hook triggering idempotent seeding when enabled
├── db/
│   ├── index.ts               # Database client & connection setup (PostgreSQL / PGlite)
│   └── schema.ts              # 17 Drizzle tables, 7 enums, FKs, and indexes
├── lib/                       # Pure domain logic, validators, auth, calculations & helpers
├── components/                # Shared UI primitives, header/footer, charts & providers
└── app/
    ├── (site)/                # Buyer storefront, product discovery, cart, orders & account
    ├── dashboard/             # Role-scoped seller/buyer operational dashboards
    ├── admin/                 # Platform administration console
    └── api/                   # REST JSON & invoice/zip download Route Handlers
```

## Request Lifecycle & API Architecture

1. **Middleware-Free Header Enforcement (`next.config.ts`)**: All routes receive `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()` headers.
2. **Route Handler Wrapper (`src/lib/api.ts`)**: API handlers use `wrap(...)` to catch `ApiError`, `ZodError`, and unexpected errors cleanly into JSON envelopes (`{ ok, data }` / `{ ok: false, error, details }`).
3. **Authentication & RBAC (`src/lib/auth.ts`, `src/lib/auth-core.ts`)**:
   - Passwords are hashed with `bcryptjs` (`hashPassword` / `verifyPassword`).
   - Sessions use HS256 JWT cookies via `jose` (`createSessionToken` / `verifySessionToken`).
   - `parseSessionUserId` guards cookie subject claims; `toPublicUser` strips `passwordHash` and reset secrets.
   - `requireRole(...)` enforces role permissions (`manufacturer`, `wholesaler`, `retailer`, `admin`) and checks `suspended` status.
4. **Domain & Validation Modules (`src/lib/`)**:
   - `validators.ts`, `product-filters.ts`, `payment-validation.ts`, `upload-guard.ts`, `safe-redirect.ts`
   - `order-calc.ts`, `orders.ts`, `cart-grouping.ts`, `gst-invoice.ts`, `workflows.ts`, `order-timeline.ts`
   - `audit.ts`, `notify.ts`, `json-arrays.ts`, `rate-limit.ts`, `sanitize.ts`
   - `csv-export.ts`, `user-display.ts`, `seo.ts`, `api-pagination.ts`, `client-api.ts`

## Core Workflows

### Buyer Checkout & Order Splitting (`src/lib/orders.ts`, `src/lib/cart-grouping.ts`)
- Cart lines are grouped per verified, non-suspended seller.
- Applicable bulk `price_tiers` override unit price when line quantity meets `minQty`.
- Per-line taxable amounts, GST, and seller-level shipping charges are calculated server-side inside transactions.
- Accepting or creating orders decrements product inventory and appends `timeline` events (`pushTimeline`).

### GST Invoicing (`src/lib/gst-invoice.ts`, `src/app/api/orders/[id]/invoice/route.ts`)
- Compares buyer and seller GSTIN 2-digit state codes via `extractStateCodeFromGstin` / `isInterstateSupply`.
- Computes CGST + SGST for intra-state orders or IGST for inter-state orders via `computeGstTaxSplit`, plus `amountInWordsInr`.

### RFQ Negotiations & Order State Machine (`src/lib/workflows.ts`)
- RFQ lifecycle flows through `requested`, `quoted`, `countered`, `accepted`, `rejected`, and `cancelled`, persisting JSON negotiation threads (`parseThread`).
- Order lifecycle flows through `pending` -> `accepted` -> `processing` -> `shipped` -> `delivered` (or terminal `rejected` / `cancelled` with inventory restoration).
