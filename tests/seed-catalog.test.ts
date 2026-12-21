import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORY_SEED, DEMO_ACCOUNTS, PRODUCT_CATALOG } from "@/lib/seed-catalog";
import { slugify } from "@/lib/utils";
import { isSafeWebsiteUrl } from "@/lib/validators";

test("DEMO_ACCOUNTS exposes unique emails and non-empty credentials", () => {
  assert.ok(DEMO_ACCOUNTS.length >= 6);
  const emails = new Set<string>();
  for (const acc of DEMO_ACCOUNTS) {
    assert.ok(acc.email.includes("@"));
    assert.ok(acc.password.length >= 8);
    assert.equal(emails.has(acc.email.toLowerCase()), false);
    emails.add(acc.email.toLowerCase());
  }
});

test("CATEGORY_SEED produces unique non-empty URL slugs", () => {
  const slugs = new Set<string>();
  for (const cat of CATEGORY_SEED) {
    const slug = slugify(cat.name);
    assert.ok(slug.length > 0);
    assert.equal(slugs.has(slug), false);
    slugs.add(slug);
  }
});

test("PRODUCT_CATALOG has unique SKUs, valid category links, safe images, and monotonic price tiers", () => {
  const validCategories = new Set(CATEGORY_SEED.map((c) => c.name));
  const seenSkus = new Set<string>();

  for (const prod of PRODUCT_CATALOG) {
    assert.equal(seenSkus.has(prod.sku), false, `Duplicate SKU: ${prod.sku}`);
    seenSkus.add(prod.sku);
    assert.equal(validCategories.has(prod.cat), true, `Unknown category: ${prod.cat}`);
    assert.ok(prod.moq > 0);
    assert.ok(prod.price > 0);
    assert.ok(prod.stock >= prod.moq);
    assert.ok(prod.gst >= 0 && prod.gst <= 28);
    assert.equal(isSafeWebsiteUrl(prod.img), true);

    let prevQty = prod.moq;
    let prevPrice = prod.price;
    for (const [qty, tierPrice] of prod.tiers) {
      assert.ok(qty > prevQty, `${prod.sku}: tier qty ${qty} must exceed ${prevQty}`);
      assert.ok(tierPrice > 0 && tierPrice < prevPrice, `${prod.sku}: tier price ${tierPrice} must drop below ${prevPrice}`);
      prevQty = qty;
      prevPrice = tierPrice;
    }
  }
});
