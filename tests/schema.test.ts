import test from "node:test";
import assert from "node:assert/strict";
import { getTableName } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";

test("database schema defines all 17 expected tables", () => {
  const tables = [
    schema.users,
    schema.categories,
    schema.products,
    schema.priceTiers,
    schema.cartItems,
    schema.wishlists,
    schema.orders,
    schema.orderItems,
    schema.quotations,
    schema.inquiries,
    schema.reviews,
    schema.addresses,
    schema.notifications,
    schema.tickets,
    schema.payments,
    schema.shipments,
    schema.auditLogs,
  ];

  assert.deepEqual(
    tables.map((t) => getTableName(t)),
    [
      "users",
      "categories",
      "products",
      "price_tiers",
      "cart_items",
      "wishlists",
      "orders",
      "order_items",
      "quotations",
      "inquiries",
      "reviews",
      "addresses",
      "notifications",
      "tickets",
      "payments",
      "shipments",
      "audit_logs",
    ]
  );
});

test("database schema enums expose expected B2B workflow values", () => {
  assert.deepEqual(schema.roleEnum.enumValues, ["manufacturer", "wholesaler", "retailer", "admin"]);
  assert.deepEqual(schema.verificationEnum.enumValues, ["pending", "verified", "rejected"]);
  assert.deepEqual(schema.productStatusEnum.enumValues, ["pending", "approved", "rejected", "archived"]);
  assert.deepEqual(schema.orderStatusEnum.enumValues, [
    "pending",
    "accepted",
    "rejected",
    "processing",
    "shipped",
    "delivered",
    "cancelled",
  ]);
  assert.deepEqual(schema.paymentStatusEnum.enumValues, ["unpaid", "paid", "refunded"]);
  assert.deepEqual(schema.quotationStatusEnum.enumValues, [
    "requested",
    "quoted",
    "countered",
    "accepted",
    "rejected",
    "cancelled",
  ]);
  assert.deepEqual(schema.ticketStatusEnum.enumValues, ["open", "in_progress", "resolved", "closed"]);
});

test("database schema configures unique constraints and key foreign references", () => {
  const usersConfig = getTableConfig(schema.users);
  assert.ok(usersConfig.indexes.some((i) => i.config.name === "users_email_idx" && i.config.unique));

  const cartConfig = getTableConfig(schema.cartItems);
  assert.ok(cartConfig.indexes.some((i) => i.config.name === "cart_user_product_idx" && i.config.unique));

  const wishlistConfig = getTableConfig(schema.wishlists);
  assert.ok(
    wishlistConfig.indexes.some((i) => i.config.name === "wishlist_user_product_idx" && i.config.unique)
  );

  const ordersConfig = getTableConfig(schema.orders);
  assert.ok(ordersConfig.indexes.some((i) => i.config.name === "orders_number_idx" && i.config.unique));
  assert.equal(ordersConfig.foreignKeys.length, 2);

  const reviewsConfig = getTableConfig(schema.reviews);
  assert.ok(reviewsConfig.indexes.some((i) => i.config.name === "reviews_product_user_idx" && i.config.unique));
});
