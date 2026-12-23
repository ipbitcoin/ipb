import { ConvexError, v } from "convex/values";

import { isNumericSetting, SETTING_LIMITS } from "../shared/limits";
import { COINBASE_MATURITY } from "../shared/policy";
import { internal } from "./_generated/api";
import { action, internalMutation, mutation, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { trackedBalance } from "./balances";
import {
  assertServiceKey,
  cancelJob,
  drawInterval,
  getChain,
  getMempoolTotals,
  getRound,
  getTraffic,
} from "./lib";
import { ensureChain, ensureRound, mineBlock, scheduleMiner } from "./mining";
import { getSettings, settingsPatch } from "./settings";
import type { Settings } from "./settings";
import { syncTraffic } from "./traffic";
import { botKeys, faucetKey } from "./wallets";

/** Functions for apps/admin, behind the deployment's SERVICE_KEY. */

async function balanceOf(
  ctx: QueryCtx,
  addresses: string[],
  tipHeight: number
) {
  let total = 0;
  let immature = 0;
  for (const address of addresses) {
    total += (await trackedBalance(ctx, address))?.value ?? 0;
    // Immature coins are among the newest: the last 100 blocks'.
    const coins = await ctx.db
      .query("outputs")
      .withIndex("by_address_spent", (q) =>
        // oxlint-disable-next-line no-useless-undefined -- an index matches a missing field by `undefined`.
        q.eq("address", address).eq("spentBy", undefined)
      )
      .order("desc")
      .take(1000);
    for (const coin of coins) {
      const young =
        coin.coinbaseHeight !== undefined &&
        tipHeight + 1 - coin.coinbaseHeight < COINBASE_MATURITY;
      if (young) {
        immature += coin.value;
      }
    }
  }
  return { immature, spendable: total - immature };
}

export const overview = query({
  args: { serviceKey: v.string() },
  handler: async (ctx, { serviceKey }) => {
    assertServiceKey(serviceKey);
    const settings = await getSettings(ctx);
    const chain = await getChain(ctx);
    const round = await getRound(ctx);
    const totals = await getMempoolTotals(ctx);
    const traffic = await getTraffic(ctx);
    if (!chain || !round || !totals) {
      return { chain: null, settings };
    }
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const recent = await ctx.db
      .query("blocks")
      .withIndex("by_height")
      .order("desc")
      .take(2000);
    const lastDay = recent.filter((block) => block.time >= dayAgo);
    return {
      chain: {
        blocksToday: lastDay.length,
        bot: await balanceOf(
          ctx,
          botKeys().map((key) => key.address),
          chain.tipHeight
        ),
        faucet: await balanceOf(ctx, [faucetKey().address], chain.tipHeight),
        faucetAddress: faucetKey().address,
        mempool: {
          count: totals.count,
          fees: totals.fees,
          vsize: totals.vsize,
        },
        nextBlockAt: round.nextBlockAt,
        paused: chain.paused,
        roundShares: round.shares,
        tipHash: chain.tipHash,
        tipHeight: chain.tipHeight,
        tipTime: chain.tipTime,
        trafficRunning: traffic?.job !== undefined,
        txsToday: lastDay.reduce((sum, block) => sum + block.txCount - 1, 0),
      },
      settings,
    };
  },
});

/** Refuses values that would stall or flood the chain, in the admin's words. */
function checkSettings(next: Settings) {
  for (const [key, value] of Object.entries(next)) {
    if (!isNumericSetting(key) || typeof value !== "number") {
      continue;
    }
    const { max, min } = SETTING_LIMITS[key];
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new ConvexError(`${key}: um inteiro entre ${min} e ${max}.`);
    }
  }
  if (next.minIntervalSec > next.meanIntervalSec) {
    throw new ConvexError(
      "minIntervalSec não pode ser maior do que meanIntervalSec."
    );
  }
  if (next.trafficMinFeeRate > next.trafficMaxFeeRate) {
    throw new ConvexError(
      "trafficMinFeeRate não pode ser maior do que trafficMaxFeeRate."
    );
  }
}

export const updateSettings = mutation({
  args: { patch: settingsPatch, serviceKey: v.string() },
  handler: async (ctx, { patch, serviceKey }) => {
    assertServiceKey(serviceKey);
    checkSettings({ ...(await getSettings(ctx)), ...patch });
    await ensureRound(ctx);
    const row = await ctx.db.query("settings").first();
    if (row) {
      await ctx.db.patch(row._id, patch);
    }
    await syncTraffic(ctx);
  },
});

export const mineNow = mutation({
  args: { serviceKey: v.string() },
  handler: async (ctx, { serviceKey }) => {
    assertServiceKey(serviceKey);
    await ensureRound(ctx);
    await mineBlock(ctx);
  },
});

export const setPaused = mutation({
  args: { paused: v.boolean(), serviceKey: v.string() },
  handler: async (ctx, { paused, serviceKey }) => {
    assertServiceKey(serviceKey);
    const { chain, round } = await ensureRound(ctx);
    await ctx.db.patch(chain._id, { paused });
    if (paused) {
      await cancelJob(ctx, round.minerJob);
      await ctx.db.patch(round._id, { minerJob: undefined });
      return;
    }
    const settings = await getSettings(ctx);
    await scheduleMiner(ctx, round, Date.now() + drawInterval(settings));
  },
});

/** Tables wiped in batches, possibly across many mutations. */
const WIPED_TABLES = [
  "blocks",
  "txs",
  "outputs",
  "shares",
  "faucetClaims",
  // Its bitcoin went with the chain, so the bank starts over too.
  "bankDeposits",
  "bankEntries",
  "bankAccounts",
] as const;

/**
 * One-row tables, and the dozen balances, replaced together by `restart`:
 * a reset that stops halfway leaves the chain whole and resettable, never a
 * chain row without its round.
 */
const SINGLETON_TABLES = [
  "balances",
  "round",
  "mempoolTotals",
  "traffic",
  "chain",
] as const;

export const stopJobs = internalMutation({
  args: {},
  handler: async (ctx) => {
    const chain = await getChain(ctx);
    if (chain) {
      await ctx.db.patch(chain._id, { paused: true, resetting: true });
    }
    const round = await getRound(ctx);
    if (round) {
      await cancelJob(ctx, round.minerJob);
      await ctx.db.patch(round._id, { minerJob: undefined });
    }
    const traffic = await getTraffic(ctx);
    if (traffic) {
      await cancelJob(ctx, traffic.job);
      await ctx.db.patch(traffic._id, { job: undefined });
    }
  },
});

export const wipe = internalMutation({
  args: {
    table: v.union(...WIPED_TABLES.map((table) => v.literal(table))),
  },
  handler: async (ctx, { table }) => {
    const rows = await ctx.db.query(table).take(1000);
    for (const row of rows) {
      await ctx.db.delete(row._id);
    }
    return rows.length;
  },
});

/** Swaps the old chain's rows for a new genesis in one transaction. */
export const restart = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const table of SINGLETON_TABLES) {
      for (const row of await ctx.db.query(table).take(100)) {
        await ctx.db.delete(row._id);
      }
    }
    await ensureChain(ctx);
    await syncTraffic(ctx);
  },
});

/**
 * Deletes the chain and starts a new one from a new genesis block.
 * Settings and prices stay. Wallets notice the new genesis hash.
 */
export const resetChain = action({
  args: { serviceKey: v.string() },
  handler: async (ctx, { serviceKey }) => {
    assertServiceKey(serviceKey);
    await ctx.runMutation(internal.admin.stopJobs, {});
    for (const table of WIPED_TABLES) {
      let deleted = 1;
      while (deleted > 0) {
        deleted = await ctx.runMutation(internal.admin.wipe, { table });
      }
    }
    await ctx.runMutation(internal.admin.restart, {});
  },
});
