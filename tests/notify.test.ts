import test from "node:test";
import assert from "node:assert/strict";
import { parseThread, parseTimeline, pushTimeline } from "@/lib/json-arrays";

test("parseTimeline returns empty array for invalid JSON or non-array payloads", () => {
  assert.deepEqual(parseTimeline(null), []);
  assert.deepEqual(parseTimeline("{"), []);
  assert.deepEqual(parseTimeline('{"status":"pending"}'), []);
});

test("parseTimeline filters out malformed entries and keeps valid timeline events", () => {
  const raw = JSON.stringify([
    null,
    42,
    { status: "pending" },
    { status: "pending", label: "Order placed", at: "2026-01-01T00:00:00Z", by: "Buyer" },
  ]);
  const events = parseTimeline(raw);
  assert.equal(events.length, 1);
  assert.equal(events[0].label, "Order placed");
});

test("pushTimeline appends a timestamped event without mutating invalid input", () => {
  const next = pushTimeline("corrupted", { status: "accepted", label: "Accepted", by: "Seller" });
  assert.equal(next.length, 1);
  assert.equal(next[0].status, "accepted");
  assert.ok(!Number.isNaN(Date.parse(next[0].at)));
});

test("parseThread extracts only valid thread messages", () => {
  const raw = JSON.stringify([
    "bad",
    { from: "Support" },
    { from: "Buyer", role: "retailer", text: "Need ETA", at: "2026-01-01T00:00:00Z", quote: 450 },
  ]);
  const thread = parseThread(raw);
  assert.equal(thread.length, 1);
  assert.equal(thread[0].text, "Need ETA");
  assert.equal(thread[0].quote, 450);
});
