# BULKBRIDGE — Complete Full-Stack B2B Wholesale Marketplace

BULKBRIDGE is a production-grade, database-backed B2B wholesale marketplace connecting verified **Manufacturers**, **Wholesalers**, **Retailers**, and **Platform Administrators**. Built with Next.js (App Router), React, TypeScript, Tailwind CSS, Drizzle ORM, and PostgreSQL, every feature persists to a real relational database with role-based JWT authentication, GST calculations, tiered bulk pricing, quotation negotiations, shipping management, invoicing, and analytics.

> **Architecture Note:** This project runs as a unified full-stack Next.js App Router application (React frontend + REST API backend under `src/app/api/`) connected to **PostgreSQL** via Drizzle ORM (matching the PostgreSQL database provided in this environment). All 17 relational tables include proper primary keys, foreign keys, unique constraints, indexes, and SQL migrations in `drizzle/`.

---

## Core Features

### 1. Authentication, Security & Roles
- **Four roles:** `manufacturer`, `wholesaler`, `retailer`, `admin`
- **Security:** `bcryptjs` password hashing, HTTP-only HS256 JWT session cookies (`jose`), `zod` request validation on every API route, sliding-window auth rate limiting, global security headers (`next.config.ts`), magic-byte upload verification, audit metadata redaction, role-based access control (RBAC), account suspension checks, and single-use password reset tokens (`/forgot-password`, `/reset-password`).
- **Business Verification:** Manufacturers and wholesalers submit GSTIN and business details; administrators verify or reject accounts before listing/full trade access is enabled.

### 2. Manufacturer Module (`/dashboard/*`)
- Full product CRUD (create, edit, archive, delete) with **image upload** (`/api/upload`) or URL.
- Minimum Order Quantity (MOQ), wholesale pricing, MRP, GST rate, and **bulk discount slabs** (`price_tiers`).
- Live **inventory management** (`/dashboard/inventory`) with low-stock threshold alerts.
- **Incoming order management** (`/dashboard/orders`): accept, reject (with automatic stock restoration & reason), mark processing, dispatch with carrier + tracking number, and mark delivered.
- **Quotation desk** (`/dashboard/quotations`): respond to RFQs, negotiate multi-turn price offers, and track conversions.
- **Customer inquiries** (`/dashboard/inquiries`), **sales analytics** (`/dashboard/analytics`), and **GST invoices** (`/dashboard/invoices`) with formula-safe CSV export.

### 3. Wholesaler & Retailer Module (`/products`, `/manufacturers`, `/compare`, `/cart`, `/orders`, `/quotations`, `/account`)
- Marketplace search, category browsing (`/categories`), and advanced filters (price range, max MOQ, minimum rating, in-stock only, sorting, pagination).
- **Supplier directory** (`/manufacturers`, `/manufacturers/[id]`) and **side-by-side product & supplier price comparison** (`/compare` and in-marketplace compare modal).
- **Shopping cart & checkout** (`/cart`, `/checkout`): automatic supplier grouping, tiered bulk price recalculation, per-line GST calculation, freight calculation, saved addresses, and **UPI / Card / Net Banking / Wallet / Trade Credit** payment flow (simulated payment mode when PSP credentials are not configured).
- **Order tracking & reordering** (`/orders`, `/orders/[id]`): progress bar, timeline events, verified carrier shipment tracking links, one-click reorder, downloadable **GST Tax Invoices** (`/api/orders/[id]/invoice` with intra-state CGST+SGST / inter-state IGST splits), and **verified-purchase supplier ratings/reviews**.
- **Wishlist**, **saved addresses**, **notifications** (`/notifications`), and **support tickets** (`/support`).

### 4. Administrator Console (`/admin`)
- Platform-wide **statistics** and **revenue analytics** (GMV, settled revenue, platform commission, monthly charts, low-stock monitor, audit log).
- **User management** (create, edit, role update, suspend/reinstate, delete).
- **Business verification queue** (approve/reject manufacturers & wholesalers).
- **Product approval queue** (approve/reject listings with moderation notes).
- **Order monitoring**, **category CRUD**, and **complaint/support ticket resolution**.

---

## Design System
Strict enterprise palette (zero blue/white defaults):
- Deep Charcoal: `#171A19`
- Graphite: `#222725`
- Emerald Green: `#18A875`
- Warm Gold: `#D6AD63`
- Ivory: `#F3F0E8`

---

## Technologies Used
- **Frontend:** React 19, Next.js 16 (App Router), Tailwind CSS v4, Lucide React icons, custom SVG charts
- **Backend:** Node.js REST API Route Handlers (`src/app/api/**`), Zod validation, `bcryptjs`, `jose` (JWT)
- **Database:** PostgreSQL + Drizzle ORM (`drizzle-orm`, `drizzle-kit`, `pg`)

---

## Folder Structure

```text
bulkbridge/
├── drizzle/                        # Generated SQL migration files (17 tables)
├── public/
│   └── downloads/
│       └── bulkbridge-source.zip   # Complete downloadable project archive
├── scripts/
│   └── e2e-test.mjs                # Automated end-to-end test suite (5 workflows)
├── src/
│   ├── instrumentation.ts          # Auto-seeds demo dataset on boot when DB is empty
│   ├── db/
│   │   ├── index.ts                # PostgreSQL connection pool & Drizzle client
│   │   └── schema.ts               # Relational schema (17 tables, enums, FKs, indexes)
│   ├── lib/
│   │   ├── api.ts                  # API response envelope, error handling & RBAC guards
│   │   ├── auth.ts                 # bcrypt hashing, JWT session cookies, getCurrentUser
│   │   ├── client-api.ts           # Typed browser fetch helper
│   │   ├── notify.ts               # Notifications, audit logs, timelines, threads
│   │   ├── orders.ts               # Order creation, GST/freight totals, stock deduction
│   │   ├── seed.ts                 # Idempotent demo data seeder
│   │   ├── session-store.ts        # Client session store
│   │   └── utils.ts                # Currency, GST, bulk pricing & date helpers
│   ├── components/                 # Reusable UI, charts, header, footer, dashboard shell
│   └── app/
│       ├── (site)/                 # Storefront, marketplace, auth, cart, orders, account
│       ├── dashboard/              # Manufacturer & buyer dashboards
│       ├── admin/                  # Administrator console
│       └── api/                    # Full REST API endpoints
├── .env.example                    # Environment configuration template
├── drizzle.config.json             # Drizzle Kit config
├── next.config.ts                  # Next.js configuration
├── package.json                    # Dependencies & npm scripts
└── README.md                       # This file
```

---

## Prerequisites
- **Node.js 20+** and **npm 10+**
- **PostgreSQL 15+** running locally (default port `5432`)

---

## Installation & Running Locally (Windows CMD)

Open **Command Prompt (`cmd.exe`)** and run the following commands step by step:

```cmd
REM 1. Extract bulkbridge-source.zip and open the project folder
cd C:\path\to\bulkbridge

REM 2. Copy the environment configuration template
copy .env.example .env

REM 3. Edit .env if your PostgreSQL username, password, or database name differs
REM    Default: DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
notepad .env

REM 4. Create the PostgreSQL database (if not already created)
psql -U postgres -h 127.0.0.1 -p 5432 -c "CREATE DATABASE app_db;"

REM 5. Install all dependencies
npm install

REM 6. Push the database schema (creates all 17 tables, enums, foreign keys & indexes)
npx drizzle-kit push

REM 7. Start the application in development mode (frontend + backend REST APIs)
npm run dev
```

For a **production build** on Windows CMD:

```cmd
npm run build
npm run start
```

> Both the React frontend and Node.js REST API backend are served together by Next.js on port `3000`. The first boot automatically seeds demo users, categories, products, orders, quotations, and tickets if the database is empty (or trigger manually via `GET http://localhost:3000/api/seed`).

---

## Localhost URLs

| Service | Localhost URL |
|---|---|
| Frontend Marketplace (Home) | `http://localhost:3000` |
| Marketplace Catalogue | `http://localhost:3000/products` |
| Supplier Directory | `http://localhost:3000/manufacturers` |
| Sign In / Registration | `http://localhost:3000/login` / `http://localhost:3000/register` |
| Manufacturer / Buyer Dashboard | `http://localhost:3000/dashboard` |
| Admin Console | `http://localhost:3000/admin` |
| Backend API Base URL | `http://localhost:3000/api` |
| Backend Health Check | `http://localhost:3000/api/health` |
| Download Project Source ZIP | `http://localhost:3000/api/download-zip` (or `/downloads/bulkbridge-source.zip`) |

---

## Demo Login Credentials

All accounts are seeded into PostgreSQL automatically and work immediately at `http://localhost:3000/login`:

| Role | Email | Password | Status |
|---|---|---|---|
| **Administrator** | `admin@bulkbridge.io` | `Admin@123` | Verified |
| **Manufacturer** (Nextron Electronics) | `sales@nextron.in` | `Mfg@12345` | Verified |
| **Manufacturer** (Surya Foods) | `hello@suryafoods.in` | `Mfg@12345` | Verified |
| **Manufacturer** (Vardhman Textile Mills) | `contact@vardhmanmil.com` | `Mfg@12345` | Verified |
| **Manufacturer** (IronCraft Tools) | `info@ironcrafttools.in` | `Mfg@12345` | Pending Verification |
| **Wholesaler** (Prime Distribution Co) | `buyer@primedist.in` | `Whl@12345` | Verified |
| **Retailer** (Kirana King Retail) | `owner@kiranaking.in` | `Ret@12345` | Verified |

---

## Environment Variables (`.env.example`)

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@127.0.0.1:5432/app_db` |
| `USE_PGLITE` | Use local embedded `@electric-sql/pglite` instead of PostgreSQL | `false` |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin URL for SEO & OpenGraph metadata | `http://localhost:3000` |
| `JWT_SECRET` | HS256 secret for signing HTTP-only auth cookies | Random string |
| `PLATFORM_COMMISSION_RATE` | Platform commission % for admin analytics | `2.5` |
| `DISABLE_AUTO_SEED` | Disable automatic demo seeding on startup | `false` |
| `RAZORPAY_KEY_SECRET` / `STRIPE_SECRET_KEY` | Optional live payment credentials (falls back to simulated mode when omitted) | *(unset)* |

---

## Documentation

- [Architecture Overview](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Database Schema & Migrations](docs/DATABASE.md)
- [Testing Guide](docs/TESTING.md)
- [Deployment & Operations Guide](docs/DEPLOYMENT.md)
- [Development Roadmap](docs/ROADMAP.md)
- [Contributing Guidelines](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)

---

## Testing Instructions

### Quality Checks, Unit & PGlite Integration Tests
Run linting, strict TypeScript typechecking, unit + PGlite database integration tests, and production build checks without needing an external database:

```cmd
npm run lint
npm run typecheck
npm test
npm run build
```

### Automated End-to-End Test Suite
With the server running on `http://localhost:3000`, run:

```cmd
node scripts/e2e-test.mjs
```

This tests all 5 required workflows end to end against the live server and PostgreSQL database:
1. **Workflow 1:** Manufacturer registers → Admin verifies → Manufacturer adds product with bulk tiers → Admin approves → Product appears in marketplace.
2. **Workflow 2:** Retailer registers → Searches & filters products → Adds to cart (with MOQ & tier validation) → Checks out → Simulated UPI payment → GST invoice generated.
3. **Workflow 3:** Manufacturer receives order → Accepts → Ships with tracking → Retailer tracks shipment → Delivered → Buyer reviews & reorders.
4. **Workflow 4:** Wholesaler requests quotation → Manufacturer quotes → Wholesaler counters → Wholesaler accepts → Purchase order auto-generated.
5. **Workflow 5:** Admin manages users, suspends/reinstates accounts, manages categories, monitors orders, resolves support tickets, and views platform analytics.

---

## Downloadable ZIP Contents

`public/downloads/bulkbridge-source.zip` includes:
- Complete frontend source code (`src/app/**`, `src/components/**`)
- Complete backend REST API source code (`src/app/api/**`, `src/lib/**`, `src/instrumentation.ts`)
- Database schema (`src/db/schema.ts`, `src/db/index.ts`) and generated SQL migrations (`drizzle/**`)
- End-to-end automated test script (`scripts/e2e-test.mjs`)
- Configuration files (`package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `drizzle.config.json`, `postcss.config.mjs`, `eslint.config.mjs`, `.env.example`)
- Complete `README.md` with Windows CMD setup instructions
