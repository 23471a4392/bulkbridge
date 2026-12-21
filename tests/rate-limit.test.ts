import test from "node:test";
import assert from "node:assert/strict";
import { SlidingWindowRateLimiter } from "@/lib/rate-limit";

test("SlidingWindowRateLimiter allows up to maxRequests and blocks excess within window", () => {
  const limiter = new SlidingWindowRateLimiter({ maxRequests: 3, windowMs: 1000 });
  const t0 = 10_000;

  assert.equal(limiter.check("ip:1", t0).allowed, true);
  assert.equal(limiter.check("ip:1", t0 + 100).remaining, 1);
  assert.equal(limiter.check("ip:1", t0 + 200).allowed, true);

  const blocked = limiter.check("ip:1", t0 + 300);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.resetAfterMs > 0);
});

test("SlidingWindowRateLimiter isolates keys and expires old timestamps", () => {
  const limiter = new SlidingWindowRateLimiter({ maxRequests: 2, windowMs: 1000 });
  const t0 = 20_000;

  assert.equal(limiter.check("user:a", t0).allowed, true);
  assert.equal(limiter.check("user:a", t0 + 50).allowed, true);
  assert.equal(limiter.check("user:a", t0 + 100).allowed, false);

  // Separate key remains unaffected
  assert.equal(limiter.check("user:b", t0 + 100).allowed, true);

  // Once window passes, user:a is allowed again
  assert.equal(limiter.check("user:a", t0 + 1050).allowed, true);
});
