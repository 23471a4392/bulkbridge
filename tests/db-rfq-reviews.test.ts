import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { pushSchema } from "drizzle-kit/api";
import { and, eq, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import { parseThread } from "@/lib/json-arrays";

test("PGlite enforces unique product reviews per buyer, updates aggregates, and persists RFQ threads", async () => {
  const client = new PGlite();
  try {
    const db = drizzle(client);
    const { apply } = await pushSchema(schema, db);
    await apply();

    const [seller] = await db
      .insert(schema.users)
      .values({
        name: "Kaveri Fasteners",
        email: "seller@rfq-test.local",
        passwordHash: "hash",
        role: "manufacturer",
        verificationStatus: "verified",
      })
      .returning();

    const [buyerOne] = await db
      .insert(schema.users)
      .values({
        name: "Buyer One",
        email: "buyer1@rfq-test.local",
        passwordHash: "hash",
        role: "retailer",
        verificationStatus: "verified",
      })
      .returning();

    const [buyerTwo] = await db
      .insert(schema.users)
      .values({
        name: "Buyer Two",
        email: "buyer2@rfq-test.local",
        passwordHash: "hash",
        role: "wholesaler",
        verificationStatus: "verified",
      })
      .returning();

    const [category] = await db
      .insert(schema.categories)
      .values({ name: "Fasteners", slug: "fasteners" })
      .returning();

    const [product] = await db
      .insert(schema.products)
      .values({
        sellerId: seller.id,
        categoryId: category.id,
        name: "SS 304 Hex Bolt M12",
        slug: "ss-304-hex-bolt-m12",
        sku: "BB-BOLT-M12",
        moq: 100,
        price: "14.00",
        gstRate: "18.00",
        stock: 2000,
        status: "approved",
      })
      .returning();

    const [reviewOne] = await db
      .insert(schema.reviews)
      .values({
        productId: product.id,
        userId: buyerOne.id,
        sellerId: seller.id,
        rating: 5,
        title: "Consistent metallurgy",
        comment: "Zero thread defects across two pallets.",
      })
      .returning();

    await db.insert(schema.reviews).values({
      productId: product.id,
      userId: buyerTwo.id,
      sellerId: seller.id,
      rating: 3,
      title: "Good finish",
      comment: "Dispatch took an extra day.",
    });

    await assert.rejects(
      () =>
        db.insert(schema.reviews).values({
          productId: product.id,
          userId: buyerOne.id,
          sellerId: seller.id,
          rating: 4,
        }),
      (err: unknown) =>
        err instanceof Error &&
        /reviews_product_user_idx|unique|duplicate/i.test(`${err.message} ${String(err.cause ?? "")}`)
    );

    const [statsBeforeDelete] = await db
      .select({
        cnt: sql<number>`count(*)::int`,
        avg: sql<string>`round(avg(${schema.reviews.rating}), 2)::text`,
      })
      .from(schema.reviews)
      .where(eq(schema.reviews.productId, product.id));

    assert.equal(statsBeforeDelete.cnt, 2);
    assert.equal(statsBeforeDelete.avg, "4.00");

    await db
      .delete(schema.reviews)
      .where(and(eq(schema.reviews.id, reviewOne.id), eq(schema.reviews.userId, buyerOne.id)));

    const [statsAfterDelete] = await db
      .select({
        cnt: sql<number>`count(*)::int`,
        avg: sql<string>`round(avg(${schema.reviews.rating}), 2)::text`,
      })
      .from(schema.reviews)
      .where(eq(schema.reviews.productId, product.id));

    assert.equal(statsAfterDelete.cnt, 1);
    assert.equal(statsAfterDelete.avg, "3.00");

    const initialThread = [
      { from: buyerOne.name, role: "buyer", text: "Requesting 5000 pcs quote", at: "2026-10-01T10:00:00.000Z" },
    ];
    const [rfq] = await db
      .insert(schema.quotations)
      .values({
        quoteNumber: "QT-2026-0001",
        buyerId: buyerOne.id,
        sellerId: seller.id,
        productId: product.id,
        productName: product.name,
        quantity: 5000,
        targetPrice: "11.50",
        status: "requested",
        thread: JSON.stringify(initialThread),
      })
      .returning();

    const updatedThread = [
      ...parseThread(rfq.thread),
      { from: seller.name, role: "seller", text: "Quoted Rs 12.00 EXW", at: "2026-10-01T12:00:00.000Z", quote: 12 },
    ];

    const [quoted] = await db
      .update(schema.quotations)
      .set({
        status: "quoted",
        quotedPrice: "12.00",
        thread: JSON.stringify(updatedThread),
      })
      .where(eq(schema.quotations.id, rfq.id))
      .returning();

    assert.equal(quoted.status, "quoted");
    assert.equal(quoted.quotedPrice, "12.00");
    assert.equal(parseThread(quoted.thread).length, 2);
  } finally {
    await client.close();
  }
});
