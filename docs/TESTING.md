# Testing Guide

BulkBridge validates code quality across static linting, strict TypeScript typechecking, Node.js unit and in-memory database integration tests, and full-stack end-to-end tests.

## Quick Verification Commands

| Check | Command | Purpose |
|---|---|---|
| ESLint | `npm run lint` | Runs `eslint .` across Next.js App Router rules and TypeScript files |
| TypeScript | `npm run typecheck` | Runs `tsc --noEmit` with strict mode enabled |
| Unit & DB Tests | `npm test` | Runs `node --import ./scripts/ts-alias-loader.mjs --test tests/*.test.ts` |
| End-to-End Suite | `npm run test:e2e` | Executes `node scripts/e2e-test.mjs` against a running server on port 3000 |
| Production Build | `npm run build` | Builds Next.js routes and verifies static/server compilation |

## Unit & Domain Logic Suites (`tests/*.test.ts`)

The native `node --test` suite runs without an external PostgreSQL daemon using `./scripts/ts-alias-loader.mjs` to resolve `@/*` imports:

- **Validation & Security:** `validators.test.ts`, `sanitize.test.ts`, `rate-limit.test.ts`, `upload-validation.test.ts`, `safe-redirect.test.ts`, `audit-log.test.ts`, `auth-session.test.ts`
- **Commerce, Pricing & GST Billing:** `pricing.test.ts`, `orders-calc.test.ts`, `cart-grouping.test.ts`, `gst-invoice.test.ts`, `payment-validation.test.ts`, `workflows.test.ts`, `order-timeline.test.ts`
- **API, Seed & Utilities:** `api-helpers.test.ts`, `client-api.test.ts`, `product-filters.test.ts`, `csv-export.test.ts`, `formatting.test.ts`, `utils-math.test.ts`, `user-display.test.ts`, `notify.test.ts`, `seo.test.ts`, `seed-catalog.test.ts`, `schema.test.ts`

## In-Memory PostgreSQL (`PGlite`) Integration Tests

Database integration suites push the full Drizzle schema (`drizzle-kit/api` `pushSchema`) onto an ephemeral `@electric-sql/pglite` instance cleanly on each run:

- `tests/db-integration.test.ts`: Verifies schema creation, unique cart index constraints, orders, and order items.
- `tests/db-rfq-reviews.test.ts`: Verifies unique `(product_id, user_id)` review indexes, average rating recalculation after delete, and RFQ negotiation thread updates.
- `tests/db-seed-integration.test.ts`: Verifies idempotent seeding of `CATEGORY_SEED`, `PRODUCT_CATALOG`, and `priceTiers`.

### Authoring New Tests

Keep pure domain helpers under `src/lib/` isolated from top-level `import { db } from "@/db"` or Next.js request APIs (`next/headers`) so they can be imported directly under `node --test`. For query or constraint tests, instantiate `new PGlite()` + `drizzle(client)` inside a `try { ... } finally { await client.close(); }` block.

## End-to-End Test Suite (`npm run test:e2e`)

1. Ensure PostgreSQL is running and `.env` points to your database (`npx drizzle-kit push`).
2. Start the server (`npm run dev` or `npm run build && npm run start`).
3. Run `npm run test:e2e` to test registration/verification, buyer checkout with bulk pricing, order shipment & review flows, RFQ negotiation, and admin controls.
