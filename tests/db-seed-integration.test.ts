import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { pushSchema } from "drizzle-kit/api";
import { eq, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import {
  CATEGORY_SEED,
  PRODUCT_CATALOG,
  type SeedSellerKey,
} from "@/lib/seed-catalog";
import { slugify } from "@/lib/utils";

test("PGlite persists CATEGORY_SEED, PRODUCT_CATALOG, and tiered pricing idempotently", async () => {
  const client = new PGlite();
  try {
    const db = drizzle(client);
    const { apply } = await pushSchema(schema, db);
    await apply();

    const sellerKeys: SeedSellerKey[] = ["mfg1", "mfg2", "mfg3", "mfg4"];
    const sellerMap = new Map<SeedSellerKey, number>();

    for (const key of sellerKeys) {
      const [user] = await db
        .insert(schema.users)
        .values({
          name: `Manufacturer ${key.toUpperCase()}`,
          email: `${key}@seed-test.local`,
          passwordHash: "hash",
          role: "manufacturer",
          verificationStatus: "verified",
        })
        .returning();
      sellerMap.set(key, user.id);
    }

    const seedCategories = async () => {
      const existing = await db.select().from(schema.categories);
      const byName = new Map(existing.map((c) => [c.name, c.id]));
      for (const cat of CATEGORY_SEED) {
        if (byName.has(cat.name)) continue;
        const [inserted] = await db
          .insert(schema.categories)
          .values({
            name: cat.name,
            slug: slugify(cat.name),
            description: cat.description,
            icon: cat.icon,
          })
          .returning();
        byName.set(cat.name, inserted.id);
      }
      return byName;
    };

    const catMapFirst = await seedCategories();
    const catMapSecond = await seedCategories();
    assert.equal(catMapFirst.size, CATEGORY_SEED.length);
    assert.equal(catMapSecond.size, CATEGORY_SEED.length);

    let expectedTiers = 0;
    for (const item of PRODUCT_CATALOG) {
      const sellerId = sellerMap.get(item.sellerKey);
      const categoryId = catMapSecond.get(item.cat);
      assert.ok(sellerId, `Missing seller for ${item.sellerKey}`);
      assert.ok(categoryId, `Missing category for ${item.cat}`);

      const [product] = await db
        .insert(schema.products)
        .values({
          sellerId,
          categoryId,
          name: item.name,
          slug: slugify(item.name),
          sku: item.sku,
          description: item.desc,
          imageUrl: item.img,
          unit: item.unit,
          moq: item.moq,
          price: item.price.toFixed(2),
          gstRate: item.gst.toFixed(2),
          stock: item.stock,
          status: "approved",
        })
        .returning();

      if (item.tiers.length > 0) {
        await db.insert(schema.priceTiers).values(
          item.tiers.map(([minQty, price]) => ({
            productId: product.id,
            minQty,
            price: price.toFixed(2),
          }))
        );
        expectedTiers += item.tiers.length;
      }
    }

    const [{ productCount }] = await db
      .select({ productCount: sql<number>`count(*)::int` })
      .from(schema.products);
    const [{ tierCount }] = await db
      .select({ tierCount: sql<number>`count(*)::int` })
      .from(schema.priceTiers);

    assert.equal(productCount, PRODUCT_CATALOG.length);
    assert.equal(tierCount, expectedTiers);

    const [spanner] = await db
      .select()
      .from(schema.products)
      .where(eq(schema.products.sku, "IC-TLS-012"));
    assert.ok(spanner);
    assert.equal(spanner.sellerId, sellerMap.get("mfg4"));
  } finally {
    await client.close();
  }
});
