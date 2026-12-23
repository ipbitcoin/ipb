import { v } from "convex/values";

import { addressKind, normalizeAddress } from "../shared/address";
import { faucetChallenge, meetsTarget } from "../shared/pow";
import { internalMutation, mutation, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { reject } from "./lib";
import { feeEstimates, projectBlocks } from "./mempool";
import { ensureChain } from "./mining";
import { payFrom } from "./payments";
import { getSettings } from "./settings";
import type { Settings } from "./settings";
import { faucetKey } from "./wallets";

const HOUR_MS = 60 * 60 * 1000;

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

    const estimates = feeEstimates(await projectBlocks(ctx, settings));
    const paid = await payFrom(ctx, {
      amount: settings.faucetAmount,
      feeRate: estimates.medium,
      key: faucetKey(),
      kind: "faucet",
      tipHeight: chain.tipHeight,
      to: address,
    });
    if (!paid) {
      reject("faucet-empty");
    }
    await ctx.db.insert("faucetClaims", { address, deviceId, time: now });
    return { amount: settings.faucetAmount, txid: paid.txid };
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
