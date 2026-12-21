import test from "node:test";
import assert from "node:assert/strict";
import { paginationMeta, parsePagination, parseRecordId } from "@/lib/api-pagination";

test("parseRecordId accepts positive integers and rejects decimals, zero, negatives, and text", () => {
  assert.equal(parseRecordId("42"), 42);
  assert.equal(parseRecordId(" 15 "), 15);
  assert.equal(parseRecordId("0"), null);
  assert.equal(parseRecordId("-4"), null);
  assert.equal(parseRecordId("3.14"), null);
  assert.equal(parseRecordId("abc"), null);
  assert.equal(parseRecordId(""), null);
  assert.equal(parseRecordId(undefined), null);
});

test("parsePagination computes bounded page, limit, and SQL offset safely", () => {
  assert.deepEqual(parsePagination(new URLSearchParams()), {
    page: 1,
    limit: 20,
    offset: 0,
  });

  assert.deepEqual(parsePagination(new URLSearchParams("page=3&limit=25")), {
    page: 3,
    limit: 25,
    offset: 50,
  });

  assert.deepEqual(
    parsePagination(new URLSearchParams("page=-2&limit=5000"), { maxLimit: 50 }),
    {
      page: 1,
      limit: 50,
      offset: 0,
    }
  );

  assert.deepEqual(parsePagination(new URLSearchParams("page=bad&limit=abc")), {
    page: 1,
    limit: 20,
    offset: 0,
  });
});

test("paginationMeta derives total pages accurately with floor of 1", () => {
  assert.deepEqual(paginationMeta(0, 1, 20), {
    total: 0,
    page: 1,
    limit: 20,
    pages: 1,
  });

  assert.deepEqual(paginationMeta(45, 2, 20), {
    total: 45,
    page: 2,
    limit: 20,
    pages: 3,
  });
});
