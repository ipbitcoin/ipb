import { COINBASE_MATURITY } from "../shared/policy";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { cancelJob, getChain } from "./lib";
import { acceptTx } from "./mempool";
import { getSettings } from "./settings";
import { botKeys, signPayment } from "./wallets";

const TICK_MS = 10_000;

function pick<T>(items: T[]): T | undefined {
  return items[Math.floor(Math.random() * items.length)];
}

/** Log-uniform, so cheap transactions outnumber expensive ones. */
function sampleFeeRate(min: number, max: number): number {
  const low = Math.log(Math.max(1, min));
  const high = Math.log(Math.max(min, max));
  return Math.max(1, Math.round(Math.exp(low + Math.random() * (high - low))));
}

/** Starts or stops the bot to match the settings. */
export async function syncTraffic(ctx: MutationCtx): Promise<void> {
  const chain = await getChain(ctx);
  if (!chain) {
    return;
  }
  const settings = await getSettings(ctx);
  await cancelJob(ctx, chain.trafficJob);
  const trafficJob = settings.trafficEnabled
    ? await ctx.scheduler.runAfter(0, internal.traffic.tick, {})
    : undefined;
  await ctx.db.patch(chain._id, { trafficJob });
}

/**
 * Synthetic traffic: every 10 s the bot sends a batch of transactions
 * between its own addresses at random fee rates, so the mempool fills and
 * fee choice matters. Same rules as any wallet.
 */
export const tick = internalMutation({
  args: {},
  handler: async (ctx) => {
    const chain = await getChain(ctx);
    const settings = await getSettings(ctx);
    if (!chain || !settings.trafficEnabled) {
      return;
    }
    const perTick = (settings.trafficTxPerMin * TICK_MS) / 60_000;
    const count = Math.floor(perTick) + (Math.random() < perTick % 1 ? 1 : 0);
    const keys = botKeys();

    for (let i = 0; i < count; i += 1) {
      const current = await getChain(ctx);
      if (!current || current.mempoolCount >= settings.trafficMempoolCap) {
        break;
      }
      const from = pick(keys);
      const to = pick(keys);
      if (!from || !to) {
        break;
      }
      const coins = await ctx.db
        .query("outputs")
        .withIndex("by_address_spent", (q) =>
          // oxlint-disable-next-line no-useless-undefined -- an index matches a missing field by `undefined`.
          q.eq("address", from.address).eq("spentBy", undefined)
        )
        .take(20);
      const coin = pick(
        coins.filter(
          (candidate) =>
            candidate.value > 20_000 &&
            (candidate.coinbaseHeight === undefined ||
              current.tipHeight + 1 - candidate.coinbaseHeight >=
                COINBASE_MATURITY)
        )
      );
      if (!coin) {
        continue;
      }
      const amount = Math.floor(coin.value * (0.1 + Math.random() * 0.5));
      const feeRate = sampleFeeRate(
        settings.trafficMinFeeRate,
        settings.trafficMaxFeeRate
      );
      const hex = signPayment(from, coin, to.address, amount, feeRate);
      if (!hex) {
        continue;
      }
      try {
        await acceptTx(ctx, hex, "bot");
      } catch {
        // A long unconfirmed chain or a race with a block: skip this one.
      }
    }

    const trafficJob = await ctx.scheduler.runAfter(
      TICK_MS,
      internal.traffic.tick,
      {}
    );
    const latest = await getChain(ctx);
    if (latest) {
      await ctx.db.patch(latest._id, { trafficJob });
    }
  },
});
