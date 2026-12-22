# Deployment & Operations Guide

## Environment Variables

Configure environment variables from `.env.example` before starting the server:

| Variable | Required | Purpose & Defaults |
|---|---|---|
| `DATABASE_URL` | Yes (unless `USE_PGLITE=true`) | PostgreSQL connection string passed to `pg.Pool` in `src/db/index.ts` |
| `USE_PGLITE` | Optional (`false`) | Set to `"true"` to run embedded `PGlite` without external PostgreSQL |
| `PGLITE_DATA_DIR` | Optional (`./.pgdata`) | Filesystem path (or `memory://`) resolved via `src/lib/db-config.ts` when `USE_PGLITE=true` |
| `JWT_SECRET` | Yes in production | Long random secret used to sign HS256 HTTP-only session cookies |
| `NEXT_PUBLIC_SITE_URL` | Optional (`http://localhost:3000`) | Canonical public URL for metadataBase, OpenGraph, and SEO links (`src/lib/seo.ts`) |
| `PLATFORM_COMMISSION_RATE` | Optional (`2.5`) | Commission percentage clamped to `0–50%` for admin revenue analytics |
| `DISABLE_AUTO_SEED` | Optional (`false`) | Set to `"true"` to disable boot-time seeding in `src/instrumentation.ts` |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `STRIPE_SECRET_KEY`, `PAYMENT_GATEWAY_KEY` | Optional | Live PSP credentials; falls back to `simulated` mode when unset |

## Database Setup & Schema Migration

1. Provision PostgreSQL 15+ and set `DATABASE_URL` (or set `USE_PGLITE=true` for local embedded mode).
2. Push schema tables, enums, indexes, and constraints:

```cmd
npx drizzle-kit push
```

## Production Build & Startup

```cmd
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run start
```

### Health Check

- Verify service and PostgreSQL connectivity via `GET /api/health`.
- When deploying behind a reverse proxy (Nginx, Caddy, cloud load balancer), set `NEXT_PUBLIC_SITE_URL` to your HTTPS domain, ensure `DISABLE_AUTO_SEED=true` once production data exists, and rotate `JWT_SECRET` appropriately.
