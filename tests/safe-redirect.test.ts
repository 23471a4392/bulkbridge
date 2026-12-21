import test from "node:test";
import assert from "node:assert/strict";
import { homeForRole, safeNextPath } from "@/lib/safe-redirect";

test("safeNextPath allows local paths and rejects open redirects or control sequences", () => {
  assert.equal(safeNextPath("/dashboard/orders"), "/dashboard/orders");
  assert.equal(safeNextPath(" /account?tab=wishlist "), "/account?tab=wishlist");
  assert.equal(safeNextPath("https://evil.example"), null);
  assert.equal(safeNextPath("//evil.example/steal"), null);
  assert.equal(safeNextPath("/\\evil.example"), null);
  assert.equal(safeNextPath("javascript:alert(1)"), null);
  assert.equal(safeNextPath("/orders\r\nLocation: evil"), null);
  assert.equal(safeNextPath(""), null);
  assert.equal(safeNextPath(null), null);
});

test("homeForRole returns safe redirect override or role-based destination", () => {
  assert.equal(homeForRole("admin"), "/admin");
  assert.equal(homeForRole("manufacturer"), "/dashboard");
  assert.equal(homeForRole("retailer"), "/dashboard");
  assert.equal(homeForRole("retailer", "/cart"), "/cart");
  assert.equal(homeForRole("admin", "https://evil.com"), "/admin");
});
