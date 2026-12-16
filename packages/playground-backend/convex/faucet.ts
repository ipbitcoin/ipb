import { ConvexError, v } from "convex/values";

import { addressKind, normalizeAddress } from "../shared/address";
import { COINBASE_MATURITY } from "../shared/policy";
import { faucetChallenge, meetsTarget } from "../shared/pow";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { reject } from "./lib";
import { acceptTx, feeEstimates, projectBlocks } from "./mempool";
import { ensureChain } from "./mining";
import { getSettings } from "./settings";
import type { Settings } from "./settings";
import { faucetKey, signPayment } from "./wallets";

/** Coins tried per claim: each try signs and verifies a transaction. */
const MAX_TRIES = 10;
const HOUR_MS = 60 * 60 * 1000;

/** Whether a refusal only concerns the coin tried, so another may work. */
function coinProblem(error: unknown): boolean {
  if (!(error instanceof ConvexError)) {
    return false;
  }
  const data: unknown = error.data;
  const code =
    typeof data === "object" && data !== null ? Reflect.get(data, "code") : "";
  return code === "too-long-chain" || code === "spent" || code === "immature";
}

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

/** When the address and the device may both claim again (0: already). */
async function readyTime(
  ctx: QueryCtx,
  settings: Settings,
  address: string,
  deviceId: string
): Promise<number> {
  const lastForAddress = await ctx.db
    .query("faucetClaims")
    .withIndex("by_address", (q) => q.eq("address", address))
    .order("desc")
    .first();
  const lastForDevice = await ctx.db
    .query("faucetClaims")
    .withIndex("by_device", (q) => q.eq("deviceId", deviceId))
    .order("desc")
    .first();
  return Math.max(
    lastForAddress
      ? lastForAddress.time + settings.faucetAddressCooldownSec * 1000
      : 0,
    lastForDevice
      ? lastForDevice.time + settings.faucetDeviceCooldownSec * 1000
      : 0
  );
}

/** When this address and device may claim, so the app can say so up front. */
export const readyAt = query({
  args: { address: v.string(), deviceId: v.string() },
  handler: async (ctx, args) => {
    const address = normalizeAddress(args.address);
    if (!addressKind(address)) {
      return 0;
    }
    const settings = await getSettings(ctx);
    return await readyTime(ctx, settings, address, args.deviceId.slice(0, 64));
  },
});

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
    const deviceId = args.deviceId.slice(0, 64);
    const ready = await readyTime(ctx, settings, address, deviceId);
    if (ready > now) {
      reject("cooldown", ready);
    }
    // Cooldown keys come from the client, so a global budget bounds the rest.
    const lastHour = await ctx.db
      .query("faucetClaims")
      .withIndex("by_time", (q) => q.gt("time", now - HOUR_MS))
      .take(settings.faucetHourlyCap);
    const oldest = lastHour[0];
    if (oldest && lastHour.length >= settings.faucetHourlyCap) {
      reject("faucet-busy", oldest.time + HOUR_MS);
    }

    const estimates = feeEstimates(
      await projectBlocks(ctx, settings),
      settings
    );
    const key = faucetKey();
    // Enough for the payment and a fee at the medium rate, generously sized.
    const needed = settings.faucetAmount + estimates.medium * 250;
    const coins = (await spendableCoins(ctx, chain.tipHeight)).filter(
      (coin) => coin.value >= needed
    );
    for (const coin of coins.slice(0, MAX_TRIES)) {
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
      } catch (error) {
        // Its unconfirmed chain may be too long: try the next coin.
        if (!coinProblem(error)) {
          throw error;
        }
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
        // Past the longest cooldown the admin can set (7 days).
        q.lt("time", Date.now() - 8 * 24 * HOUR_MS)
      )
      .take(1000);
    for (const row of old) {
      await ctx.db.delete(row._id);
    }
  },
});
