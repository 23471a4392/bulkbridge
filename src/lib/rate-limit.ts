export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAfterMs: number;
};

/**
 * In-memory sliding-window rate limiter keyed by client identifier and action.
 * Intended to mitigate brute-force and spam bursts on auth routes.
 */
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(options: { maxRequests: number; windowMs: number; maxKeys?: number }) {
    this.maxRequests = Math.max(1, options.maxRequests);
    this.windowMs = Math.max(100, options.windowMs);
    this.maxKeys = options.maxKeys ?? 5000;
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const cutoff = now - this.windowMs;
    const prev = this.buckets.get(key) ?? [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      this.buckets.set(key, active);
      const oldest = active[0];
      return {
        allowed: false,
        remaining: 0,
        resetAfterMs: Math.max(1, oldest + this.windowMs - now),
      };
    }

    if (!this.buckets.has(key) && this.buckets.size >= this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) this.buckets.delete(oldestKey);
    }

    active.push(now);
    this.buckets.set(key, active);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      resetAfterMs: this.windowMs,
    };
  }

  reset(key?: string) {
    if (key) this.buckets.delete(key);
    else this.buckets.clear();
  }
}

export const authRateLimiter = new SlidingWindowRateLimiter({
  maxRequests: 30,
  windowMs: 60_000,
});
