import { v } from "convex/values";

import { internal } from "./_generated/api";
import { internalAction, internalMutation } from "./_generated/server";

/** Reads a number from nested JSON without trusting its shape. */
function numberAt(data: unknown, path: (string | number)[]): number | null {
  let current: unknown = data;
  for (const key of path) {
    if (typeof current !== "object" || current === null) {
      return null;
    }
    current = Reflect.get(current, key);
  }
  const value = typeof current === "string" ? Number(current) : current;
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

async function fromKraken(): Promise<{ EUR: number; USD: number } | null> {
  const response = await fetch(
    "https://api.kraken.com/0/public/Ticker?pair=XBTEUR,XBTUSD"
  );
  if (!response.ok) {
    return null;
  }
  const data: unknown = await response.json();
  const EUR = numberAt(data, ["result", "XXBTZEUR", "c", 0]);
  const USD = numberAt(data, ["result", "XXBTZUSD", "c", 0]);
  return EUR && USD ? { EUR, USD } : null;
}

async function fromCoinGecko(): Promise<{ EUR: number; USD: number } | null> {
  const response = await fetch(
    "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur,usd"
  );
  if (!response.ok) {
    return null;
  }
  const data: unknown = await response.json();
  const EUR = numberAt(data, ["bitcoin", "eur"]);
  const USD = numberAt(data, ["bitcoin", "usd"]);
  return EUR && USD ? { EUR, USD } : null;
}

/** The real BTC price, for display only: Kraken, then CoinGecko. */
export const refresh = internalAction({
  args: {},
  handler: async (ctx) => {
    let prices: { EUR: number; USD: number } | null = null;
    for (const source of [fromKraken, fromCoinGecko]) {
      try {
        prices = await source();
      } catch {
        prices = null;
      }
      if (prices) {
        break;
      }
    }
    if (prices) {
      await ctx.runMutation(internal.price.store, prices);
    }
  },
});

export const store = internalMutation({
  args: { EUR: v.number(), USD: v.number() },
  handler: async (ctx, prices) => {
    const fetchedAt = Date.now();
    for (const currency of ["EUR", "USD"] as const) {
      const existing = await ctx.db
        .query("prices")
        .withIndex("by_currency", (q) => q.eq("currency", currency))
        .unique();
      const value = prices[currency];
      if (existing) {
        await ctx.db.patch(existing._id, { fetchedAt, value });
      } else {
        await ctx.db.insert("prices", { currency, fetchedAt, value });
      }
    }
  },
});
