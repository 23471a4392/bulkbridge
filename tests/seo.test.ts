import test from "node:test";
import assert from "node:assert/strict";
import { buildSiteMetadata, DEFAULT_DESCRIPTION, DEFAULT_TITLE, getSiteUrl, SITE_NAME } from "@/lib/seo";

test("getSiteUrl normalizes valid http/https URLs and falls back cleanly on invalid input", () => {
  assert.equal(getSiteUrl("https://bulkbridge.in/").origin, "https://bulkbridge.in");
  assert.equal(getSiteUrl("not a url").toString(), "http://localhost:3000/");
  assert.equal(getSiteUrl("ftp://invalid.example").toString(), "http://localhost:3000/");
  assert.equal(getSiteUrl("").toString(), "http://localhost:3000/");
});

test("buildSiteMetadata provides template defaults and custom page metadata", () => {
  const root = buildSiteMetadata();
  assert.equal(root.description, DEFAULT_DESCRIPTION);
  assert.deepEqual(root.title, {
    default: DEFAULT_TITLE,
    template: `%s | ${SITE_NAME}`,
  });

  const page = buildSiteMetadata({
    title: "Catalog",
    description: "Browse verified suppliers.",
    path: "/products",
  });
  assert.equal(page.title, `Catalog | ${SITE_NAME}`);
  assert.equal(page.description, "Browse verified suppliers.");
  assert.equal(page.openGraph?.url, "/products");
});
