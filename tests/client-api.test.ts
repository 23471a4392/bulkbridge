import test from "node:test";
import assert from "node:assert/strict";
import { ApiClientError, api, buildApiUrl, safeApi } from "@/lib/client-api";

test("buildApiUrl skips nullish, empty, and non-finite numeric parameters", () => {
  const url = buildApiUrl("/api/products", {
    q: "steel",
    page: 2,
    inStock: false,
    minOrder: 0,
    empty: "",
    missing: undefined,
    none: null,
    bad: Number.NaN,
  });

  assert.equal(url, "/api/products?q=steel&page=2&inStock=false&minOrder=0");
});

test("buildApiUrl appends using ampersand when path already has query parameters", () => {
  assert.equal(buildApiUrl("/api/orders?scope=seller", { page: 3 }), "/api/orders?scope=seller&page=3");
  assert.equal(buildApiUrl("/api/categories", {}), "/api/categories");
});

test("api unwraps successful JSON envelopes and throws ApiClientError on API errors", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ success: true, data: { items: [1, 2, 3] } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;

    const okResult = await api<{ items: number[] }>("/api/items");
    assert.deepEqual(okResult.items, [1, 2, 3]);

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ success: false, error: "Forbidden action" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;

    await assert.rejects(
      () => api("/api/restricted"),
      (err: unknown) => err instanceof ApiClientError && err.status === 403 && err.message === "Forbidden action"
    );

    const safeResult = await safeApi("/api/restricted");
    assert.equal(safeResult, null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("api throws 408 ApiClientError when request exceeds timeoutMs", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = ((_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          reject(abortErr);
        });
      })) as typeof fetch;

    await assert.rejects(
      () => api("/api/slow", { timeoutMs: 25 }),
      (err: unknown) => err instanceof ApiClientError && err.status === 408
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
