# Database Schema & Migrations

BulkBridge uses **PostgreSQL** via **Drizzle ORM** (`src/db/schema.ts` and `src/db/index.ts`), with in-memory **PGlite** support for isolated test execution.

## PostgreSQL Enums (7)

| Enum | Values |
|---|---|
| `role_enum` | `manufacturer`, `wholesaler`, `retailer`, `admin` |
| `verification_enum` | `pending`, `verified`, `rejected` |
| `product_status_enum` | `pending`, `approved`, `rejected`, `archived` |
| `order_status_enum` | `pending`, `accepted`, `rejected`, `processing`, `shipped`, `delivered`, `cancelled` |
| `payment_status_enum` | `unpaid`, `paid`, `refunded` |
| `quotation_status_enum` | `requested`, `quoted`, `countered`, `accepted`, `rejected`, `cancelled` |
| `ticket_status_enum` | `open`, `in_progress`, `resolved`, `closed` |

## Relational Tables (17)

| Table | Purpose | Key Constraints & Relationships |
|---|---|---|
| `users` | Buyers, manufacturers & admins | `users_email_idx` (unique), `users_role_idx` |
| `categories` | Catalogue categories | Hierarchical classification referenced by products |
| `products` | Supplier SKUs, MOQ & pricing | FK `seller_id -> users.id`, `category_id -> categories.id`; `products_seller_idx`, `products_status_idx` |
| `price_tiers` | Volume discount slabs | FK `product_id -> products.id` (`onDelete: cascade`) |
| `cart_items` | Active buyer cart lines | Unique `cart_user_product_idx (user_id, product_id)` |
| `wishlists` | Saved marketplace products | Unique `wishlist_user_product_idx (user_id, product_id)` |
| `orders` | Per-seller purchase orders | Unique `orders_number_idx`, `orders_buyer_idx`, buyer/seller FKs |
| `order_items` | Line snapshots (price, GST, qty) | FK `order_id -> orders.id`, nullable FK `product_id -> products.id` (`set null`) |
| `quotations` | RFQ lifecycle & JSON negotiation threads | FKs `buyer_id`, `seller_id`, nullable `product_id` |
| `inquiries` | Pre-sales buyer questions & replies | FKs `product_id`, `buyer_id`, `seller_id` |
| `reviews` | Verified-buyer product ratings | Unique `reviews_product_user_idx (product_id, user_id)` |
| `addresses` | Saved buyer shipping addresses | FK `user_id -> users.id` (`is_default` boolean flag) |
| `notifications` | User alert inbox | FK `user_id -> users.id`, `read` state |
| `tickets` | Customer support tickets & threads | FK `user_id -> users.id`, `ticket_status_enum` |
| `payments` | Order payment settlement records | FKs `order_id -> orders.id`, `user_id -> users.id` |
| `shipments` | Carrier tracking & event logs | FK `order_id -> orders.id` |
| `audit_logs` | Redacted platform audit trail | Stores `actor_id`, `action`, `entity`, `entity_id`, bounded `meta` JSON |

## Migrations & Seeding

- Schema config lives in `drizzle.config.json` and SQL migrations are stored under `drizzle/`.
- Apply schema changes to PostgreSQL with:

```cmd
npx drizzle-kit push
```

- Bootstrapping (`src/instrumentation.ts` / `src/lib/seed.ts`) populates categories (`CATEGORY_SEED`), demo accounts (`DEMO_ACCOUNTS`), and sample listings (`PRODUCT_CATALOG`) idempotently unless `DISABLE_AUTO_SEED=true`.
- Schema structure and constraints are verified offline in Node tests (`tests/schema.test.ts`, `tests/db-integration.test.ts`, `tests/db-rfq-reviews.test.ts`, and `tests/db-seed-integration.test.ts`) using `@electric-sql/pglite`.
