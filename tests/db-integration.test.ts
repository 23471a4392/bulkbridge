import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { pushSchema } from "drizzle-kit/api";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";

test("in-memory PGlite applies full Drizzle schema and enforces unique/foreign constraints", async () => {
  const client = new PGlite();
  try {
    const db = drizzle(client);
    const { apply } = await pushSchema(schema, db);
    await apply();

    const [seller] = await db
      .insert(schema.users)
      .values({
        name: "Supplier Alpha",
        email: "alpha@bulkbridge.test",
        passwordHash: "hashed-secret",
        role: "manufacturer",
        verificationStatus: "verified",
      })
      .returning();

    const [buyer] = await db
      .insert(schema.users)
      .values({
        name: "Buyer Beta",
        email: "beta@bulkbridge.test",
        passwordHash: "hashed-secret",
        role: "retailer",
        verificationStatus: "verified",
      })
      .returning();

    const [category] = await db
      .insert(schema.categories)
      .values({
        name: "Packaging",
        slug: "packaging",
      })
      .returning();

    const [product] = await db
      .insert(schema.products)
      .values({
        sellerId: seller.id,
        categoryId: category.id,
        name: "Corrugated Carton Box",
        slug: "corrugated-carton-box",
        moq: 50,
        price: "28.50",
        gstRate: "18.00",
        stock: 500,
        status: "approved",
      })
      .returning();

    await db.insert(schema.cartItems).values({
      userId: buyer.id,
      productId: product.id,
      quantity: 100,
    });

    await assert.rejects(
      () =>
        db.insert(schema.cartItems).values({
          userId: buyer.id,
          productId: product.id,
          quantity: 20,
        }),
      (err: unknown) =>
        err instanceof Error &&
        /cart_user_product_idx|unique|duplicate/i.test(`${err.message} ${String(err.cause ?? "")}`)
    );

    const [order] = await db
      .insert(schema.orders)
      .values({
        orderNumber: "BB-2026-99001",
        buyerId: buyer.id,
        sellerId: seller.id,
        subtotal: "2850.00",
        gstAmount: "513.00",
        total: "3363.00",
        status: "pending",
        paymentStatus: "unpaid",
      })
      .returning();

    const [item] = await db
      .insert(schema.orderItems)
      .values({
        orderId: order.id,
        productId: product.id,
        productName: product.name,
        unitPrice: "28.50",
        quantity: 100,
        gstRate: "18.00",
        lineTotal: "3363.00",
      })
      .returning();

    assert.equal(item.orderId, order.id);

    await db.delete(schema.orders).where(eq(schema.orders.id, order.id));
    const remainingItems = await db
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, order.id));
    assert.equal(remainingItems.length, 0);
  } finally {
    await client.close();
  }
});
