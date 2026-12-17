import { v } from "convex/values";

import { addressKind, normalizeAddress } from "../shared/address";
import { MAX_ROUND_SHARES } from "../shared/policy";
import { meetsTarget, minerChallenge, powHashHex } from "../shared/pow";
import { mutation } from "./_generated/server";
import { getChain, getRound } from "./lib";
import { scheduleMiner } from "./mining";
import { getSettings } from "./settings";

/**
 * A browser miner's share. Accepted shares pull the next block in by the
 * share bonus (never closer than the minimum interval to the last block)
 * and earn a slice of that block's reward. Shares for an old tip are
 * stale, as in a real pool.
 */
export const submitShare = mutation({
  args: { address: v.string(), nonce: v.number(), tipHash: v.string() },
  handler: async (ctx, args) => {
    const chain = await getChain(ctx);
    if (!chain || chain.resetting || args.tipHash !== chain.tipHash) {
      return { status: "stale" as const };
    }
    const round = await getRound(ctx);
    if (!round) {
      return { status: "stale" as const };
    }
    // A global cap keeps the coinbase and the block's writes bounded.
    if (round.shares >= MAX_ROUND_SHARES) {
      return { status: "limit" as const };
    }
    const address = normalizeAddress(args.address);
    if (!addressKind(address)) {
      return { status: "invalid" as const };
    }
    const settings = await getSettings(ctx);
    const challenge = minerChallenge(chain.tipHash, address);
    if (!meetsTarget(challenge, args.nonce, settings.shareBits)) {
      return { status: "invalid" as const };
    }
    const hash = powHashHex(challenge, args.nonce);
    const duplicate = await ctx.db
      .query("shares")
      .withIndex("by_hash", (q) => q.eq("hash", hash))
      .first();
    if (duplicate) {
      return { status: "duplicate" as const };
    }
    const mine = await ctx.db
      .query("shares")
      .withIndex("by_tip_address", (q) =>
        q.eq("tipHash", chain.tipHash).eq("address", address)
      )
      .take(settings.maxSharesPerRound);
    if (mine.length >= settings.maxSharesPerRound) {
      return { status: "limit" as const };
    }

    await ctx.db.insert("shares", { address, hash, tipHash: chain.tipHash });
    const earliest = chain.tipTime + settings.minIntervalSec * 1000;
    const nextBlockAt = Math.max(
      round.nextBlockAt - settings.shareBonusSec * 1000,
      earliest
    );
    await ctx.db.patch(round._id, { shares: round.shares + 1 });
    if (nextBlockAt < round.nextBlockAt && !chain.paused) {
      await scheduleMiner(ctx, round, nextBlockAt);
    }
    return {
      nextBlockAt,
      roundShares: round.shares + 1,
      status: "accepted" as const,
      yourShares: mine.length + 1,
    };
  },
});
