# REST API Reference

All endpoints are mounted under `/api` and return JSON envelopes via `src/lib/api.ts` (`{ ok: true, data: ... }` or `{ ok: false, error: "...", details?: ... }`), except HTML/binary download endpoints (`/api/orders/[id]/invoice` and `/api/download-zip`).

## Authentication & Profile

| Route | Methods | Notes |
|---|---|---|
| `/api/auth/[action]` | `GET`, `POST` | Auth actions (`login`, `register`, `logout`, `me`, `profile`, `password`, `forgot`, `reset`) using HTTP-only JWT cookies |
| `/api/addresses` | `GET`, `POST`, `PUT`, `DELETE` | Buyer/user saved delivery addresses (`?id=` for delete) with default promotion |
| `/api/wishlist` | `GET`, `POST`, `DELETE` | Buyer product wishlist management (requires approved products on `POST`) |
| `/api/notifications` | `GET`, `PATCH`, `DELETE` | Unread counts, read marking, single notification deletion (`?id=`), and clear-all (`?all=true`) |

## Catalogue, Suppliers & Discovery

| Route | Methods | Notes |
|---|---|---|
| `/api/products` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | Search/filter/paginate (`parseProductListQuery`), create/update/moderate/delete listings & bulk slabs |
| `/api/products/[id]` | `GET`, `PATCH`, `DELETE` | Product details + price tiers + reviews; admin moderation (`approved` / `rejected` with note) & deletion |
| `/api/categories` | `GET`, `POST`, `PUT`, `DELETE` | Category listing and admin CRUD with slug conflict and non-empty product-reference guards |
| `/api/suppliers` | `GET` | Verified supplier directory & individual supplier profiles (`?id=`) |
| `/api/compare` | `GET`, `POST` | Side-by-side product & bulk tier comparison (up to 4 valid product IDs) |
| `/api/reviews` | `GET`, `POST`, `DELETE` | Verified-purchase product reviews with rating summary recalculation |
| `/api/upload` | `POST` | Image upload with MIME allowlist, magic-byte validation, and size cap |

## Cart, Orders, Payments & Fulfillment

| Route | Methods | Notes |
|---|---|---|
| `/api/cart` | `GET`, `POST`, `PATCH`, `DELETE` | Cart retrieval/count, seller-grouped totals, item upsert, quantity update (`PATCH`), and removal (`DELETE`) |
| `/api/orders` | `GET`, `POST` | List role-scoped orders (`buyer` / `seller` / `admin`) and split cart checkout into per-seller orders (`POST`) |
| `/api/orders/[id]` | `GET`, `PATCH` | Order detail + line items + payments + shipments; fulfillment status transitions, carrier tracking & stock restoration |
| `/api/orders/[id]/invoice` | `GET` | GST tax invoice HTML (`?download=false` for inline preview; computes CGST/SGST vs IGST from GSTIN state codes) |
| `/api/payments` | `GET`, `POST` | Payment ledger retrieval and UPI/card/netbanking/wallet/credit settlement (`validatePaymentPayload`) |

## Negotiations, Inquiries & Support

| Route | Methods | Notes |
|---|---|---|
| `/api/quotations` | `GET`, `POST` | List role-scoped RFQs and create new quotation requests against approved products |
| `/api/quotations/[id]` | `GET`, `PATCH` | RFQ thread view and multi-turn `quote` / `counter` / `reject` / `accept` (auto-generates order) / `cancel` |
| `/api/inquiries` | `GET`, `POST`, `PATCH` | Pre-sales buyer inquiries and seller responses / closing |
| `/api/tickets` | `GET`, `POST`, `PATCH` | Support ticket creation, replies, and status updates |

## Dashboard, Admin & Operations

| Route | Methods | Notes |
|---|---|---|
| `/api/dashboard` | `GET` | Role-scoped overview metrics, monthly trends, low-stock lists, and recommended approved suppliers |
| `/api/admin/stats` | `GET` | Platform GMV, settled revenue, configurable commission (`PLATFORM_COMMISSION_RATE`), moderation queues & audit logs |
| `/api/admin/users` | `GET`, `POST` | Admin user search/filtering and user creation |
| `/api/admin/users/[id]` | `PATCH`, `DELETE` | Role changes, verification status updates, suspension toggles, and safe account deletion |
| `/api/health` | `GET` | Database connectivity probe |
| `/api/seed` | `GET`, `POST` | Idempotent demo data seeder (`ADMIN` / bootstrap support) |
| `/api/download-zip` | `GET` | Streams `public/downloads/bulkbridge-source.zip` with `nosniff` header |
