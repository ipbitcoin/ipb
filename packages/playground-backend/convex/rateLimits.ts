import { MINUTE, RateLimiter } from "@convex-dev/rate-limiter";

import { components } from "./_generated/api";
import type { MutationCtx } from "./_generated/server";
import { reject } from "./lib";

/**
 * Bounds on what anyone can add to the database. A refused mutation rolls
 * back, its count included, so these bound what was accepted.
 */
const limiter = new RateLimiter(components.rateLimiter, {
  /** What one Bevolut account does. */
  bankAction: {
    capacity: 30,
    kind: "token bucket",
    period: MINUTE,
    rate: 20,
  },
  /** Bevolut accounts opened, everyone together. */
  bankOpen: { capacity: 200, kind: "token bucket", period: MINUTE, rate: 60 },
  /** Transactions relayed, everyone together: a full class with room. */
  broadcast: { capacity: 600, kind: "token bucket", period: MINUTE, rate: 300 },
  /** Transactions relayed from one address. */
  broadcastFrom: {
    capacity: 40,
    kind: "token bucket",
    period: MINUTE,
    rate: 20,
  },
});

type Limit = "bankAction" | "bankOpen" | "broadcast" | "broadcastFrom";

/** Counts one use of `name`, or refuses with when to try again. */
export async function limit(
  ctx: MutationCtx,
  name: Limit,
  key?: string
): Promise<void> {
  const { ok, retryAfter } = await limiter.limit(ctx, name, { key });
  if (!ok) {
    reject("rate-limited", Date.now() + retryAfter);
  }
}
