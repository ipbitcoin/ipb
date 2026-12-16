import { v } from "convex/values";

import { addressKind, normalizeAddress } from "../shared/address";
import { COINBASE_MATURITY } from "../shared/policy";
import { faucetChallenge, meetsTarget } from "../shared/pow";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, mutation } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { reject } from "./lib";
import { acceptTx, feeEstimates, projectBlocks } from "./mempool";
import { ensureChain } from "./mining";
import { getSettings } from "./settings";
import { faucetKey, signPayment } from "./wallets";

/** The faucet's spendable coins, confirmed ones first. */
async function spendableCoins(ctx: MutationCtx, tipHeight: number) {
  const { address } = faucetKey();
  const coins = await ctx.db
    .query("outputs")
    .withIndex("by_address_spent", (q) =>
      // oxlint-disable-next-line no-useless-undefined -- an index matches a missing field by `undefined`.
      q.eq("address", address).eq("spentBy", undefined)
    )
    .take(100);
  const mature = coins.filter(
    (coin) =>
      coin.coinbaseHeight === undefined ||
      tipHeight + 1 - coin.coinbaseHeight >= COINBASE_MATURITY
  );
  const confirmed: Doc<"outputs">[] = [];
  const pending: Doc<"outputs">[] = [];
  for (const coin of mature) {
    const tx = await ctx.db
      .query("txs")
      .withIndex("by_txid", (q) => q.eq("txid", coin.txid))
      .unique();
    (tx?.status === "confirmed" ? confirmed : pending).push(coin);
  }
  return [...confirmed, ...pending];
}

/**
 * Sends play coins to an address. The browser first proves a little work
 * against the current (or previous) tip; cooldowns apply per address and
 * per device.
 */
export const claim = mutation({
  args: {
    address: v.string(),
    deviceId: v.string(),
    nonce: v.number(),
    tipHash: v.string(),
  },
  handler: async (ctx, args) => {
    const chain = await ensureChain(ctx);
    const settings = await getSettings(ctx);
    if (!settings.faucetEnabled) {
      reject("faucet-off");
    }
    const address = normalizeAddress(args.address);
    if (!addressKind(address)) {
      reject("invalid-address");
    }
    const knownTip =
      args.tipHash === chain.tipHash || args.tipHash === chain.prevHash;
    if (
      !knownTip ||
      !meetsTarget(
        faucetChallenge(args.tipHash, address),
        args.nonce,
        settings.faucetBits
      )
    ) {
      reject("pow");
    }

    const now = Date.now();
    const lastForAddress = await ctx.db
      .query("faucetClaims")
      .withIndex("by_address", (q) => q.eq("address", address))
      .order("desc")
      .first();
    const addressReady =
      (lastForAddress?.time ?? 0) + settings.faucetAddressCooldownSec * 1000;
    if (addressReady > now) {
      reject("cooldown", addressReady);
    }
    const deviceId = args.deviceId.slice(0, 64);
    const lastForDevice = await ctx.db
      .query("faucetClaims")
      .withIndex("by_device", (q) => q.eq("deviceId", deviceId))
      .order("desc")
      .first();
    const deviceReady =
      (lastForDevice?.time ?? 0) + settings.faucetDeviceCooldownSec * 1000;
    if (deviceReady > now) {
      reject("cooldown", deviceReady);
    }

    const estimates = feeEstimates(
      await projectBlocks(ctx, settings),
      settings
    );
    const key = faucetKey();
    for (const coin of await spendableCoins(ctx, chain.tipHeight)) {
      const hex = signPayment(
        key,
        coin,
        address,
        settings.faucetAmount,
        estimates.medium
      );
      if (!hex) {
        continue;
      }
      try {
        const { txid } = await acceptTx(ctx, hex, "faucet");
        await ctx.db.insert("faucetClaims", { address, deviceId, time: now });
        return { amount: settings.faucetAmount, txid };
      } catch {
        // Its unconfirmed chain may be too long: try the next coin.
      }
    }
    return reject("faucet-empty");
  },
});

/** Claims older than the longest cooldown are no longer needed. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query("faucetClaims")
      .withIndex("by_time", (q) =>
        q.lt("time", Date.now() - 2 * 24 * 60 * 60 * 1000)
      )
      .take(1000);
    for (const row of old) {
      await ctx.db.delete(row._id);
    }
  },
});
