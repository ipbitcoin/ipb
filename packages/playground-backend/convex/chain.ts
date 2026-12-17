import { internalMutation, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { getChain, getMempoolTotals, getRound } from "./lib";
import { feeEstimates, projectBlocks } from "./mempool";
import { ensureRound } from "./mining";
import { getSettings } from "./settings";

export async function latestPrices(ctx: QueryCtx) {
  const rows = await ctx.db.query("prices").collect();
  const eur = rows.find((row) => row.currency === "EUR");
  const usd = rows.find((row) => row.currency === "USD");
  return {
    EUR: eur?.value ?? null,
    USD: usd?.value ?? null,
    fetchedAt: Math.max(eur?.fetchedAt ?? 0, usd?.fetchedAt ?? 0) || null,
  };
}

/**
 * The network at a glance, for every app's live header: tip, next block,
 * miner boost, mempool totals, faucet terms and the BTC price. Null until
 * the first block exists.
 */
export const status = query({
  args: {},
  handler: async (ctx) => {
    const chain = await getChain(ctx);
    const round = await getRound(ctx);
    const totals = await getMempoolTotals(ctx);
    if (!chain || !round || !totals) {
      return null;
    }
    const settings = await getSettings(ctx);
    return {
      faucet: {
        addressCooldownSec: settings.faucetAddressCooldownSec,
        amount: settings.faucetAmount,
        bits: settings.faucetBits,
        enabled: settings.faucetEnabled,
      },
      genesisHash: chain.genesisHash,
      mempool: {
        count: totals.count,
        fees: totals.fees,
        vsize: totals.vsize,
      },
      miner: {
        bits: settings.shareBits,
        bonusSec: settings.shareBonusSec,
        cutPct: settings.faucetCutPct,
        maxSharesPerRound: settings.maxSharesPerRound,
        minIntervalSec: settings.minIntervalSec,
        roundShares: round.shares,
      },
      meanIntervalSec: settings.meanIntervalSec,
      nextBlockAt: round.nextBlockAt,
      paused: chain.paused,
      prevHash: chain.prevHash,
      prices: await latestPrices(ctx),
      tipHash: chain.tipHash,
      tipHeight: chain.tipHeight,
      tipTime: chain.tipTime,
    };
  },
});

/** Projected blocks and the fee rates wallets offer. */
export const fees = query({
  args: {},
  handler: async (ctx) => {
    const settings = await getSettings(ctx);
    const projected = await projectBlocks(ctx, settings);
    return {
      estimates: feeEstimates(projected, settings),
      maxBlockVsize: settings.maxBlockVsize,
      meanIntervalSec: settings.meanIntervalSec,
      projected,
    };
  },
});

/**
 * `npx convex run chain:init` creates block 0, or moves an older chain's
 * round and totals into their own rows, without waiting for the cron.
 */
export const init = internalMutation({
  args: {},
  handler: async (ctx) => {
    await ensureRound(ctx);
  },
});
