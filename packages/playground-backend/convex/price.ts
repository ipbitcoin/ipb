import { v } from "convex/values";
import type { Infer } from "convex/values";

import { internal } from "./_generated/api";
import { internalAction, internalMutation, query } from "./_generated/server";
import { chartRange } from "./schema";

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

type ChartRange = Infer<typeof chartRange>;

/** Minutes between two points of each range, and how many it has. */
const CHARTS: Record<ChartRange, { minutes: number; points: number }> = {
  "1D": { minutes: 5, points: 288 },
  "1M": { minutes: 240, points: 180 },
  "1W": { minutes: 60, points: 168 },
  "1Y": { minutes: 1440, points: 365 },
};

/** More than Kraken ever answers with, which is 721. */
const MAX_CANDLES = 1000;

const RANGES = ["1D", "1W", "1M", "1Y"] as const;

/** Real BTC/EUR closing prices from Kraken, to draw. */
export const refreshCharts = internalAction({
  args: {},
  handler: async (ctx) => {
    for (const range of RANGES) {
      const { minutes, points } = CHARTS[range];
      try {
        const response = await fetch(
          `https://api.kraken.com/0/public/OHLC?pair=XBTEUR&interval=${minutes}`
        );
        const data: unknown = await response.json();
        // Oldest first: [time, open, high, low, close, …].
        const candles: { close: number; time: number }[] = [];
        for (let index = 0; index < MAX_CANDLES; index += 1) {
          const candle = ["result", "XXBTZEUR", index];
          const time = numberAt(data, [...candle, 0]);
          const close = numberAt(data, [...candle, 4]);
          if (!time || !close) {
            break;
          }
          candles.push({ close, time });
        }
        const shown = candles.slice(-points);
        const [first] = shown;
        if (first && shown.length > 1) {
          await ctx.runMutation(internal.price.storeChart, {
            points: shown.map((candle) => candle.close),
            range,
            start: first.time * 1000,
            step: minutes * 60_000,
          });
        }
      } catch {
        // The last chart stays until the next try.
      }
    }
  },
});

export const storeChart = internalMutation({
  args: {
    points: v.array(v.number()),
    range: chartRange,
    start: v.number(),
    step: v.number(),
  },
  handler: async (ctx, chart) => {
    const existing = await ctx.db
      .query("priceCharts")
      .withIndex("by_range", (q) => q.eq("range", chart.range))
      .unique();
    if (existing) {
      await ctx.db.replace(existing._id, chart);
    } else {
      await ctx.db.insert("priceCharts", chart);
    }
  },
});

/** One range of the BTC/EUR chart; null until it was first fetched. */
export const chart = query({
  args: { range: chartRange },
  handler: async (ctx, { range }) => {
    const row = await ctx.db
      .query("priceCharts")
      .withIndex("by_range", (q) => q.eq("range", range))
      .unique();
    return row
      ? { points: row.points, start: row.start, step: row.step }
      : null;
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
