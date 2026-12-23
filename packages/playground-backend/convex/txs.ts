import { v } from "convex/values";

import { mutation } from "./_generated/server";
import { acceptTx } from "./mempool";
import { ensureChain } from "./mining";
import { limit } from "./rateLimits";

/**
 * Relays a signed transaction from a wallet. Returns its txid, or throws a
 * ConvexError whose `code` says why it was refused ("fee-too-low",
 * "spent", "rbf-fee", ...).
 */
export const broadcast = mutation({
  args: { hex: v.string() },
  handler: async (ctx, { hex }) => {
    await ensureChain(ctx);
    const { fee, from, txid, vsize } = await acceptTx(ctx, hex, "user");
    await limit(ctx, "broadcast");
    await limit(ctx, "broadcastFrom", from);
    return { fee, txid, vsize };
  },
});
