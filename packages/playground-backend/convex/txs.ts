import { v } from "convex/values";

import { mutation } from "./_generated/server";
import { acceptTx } from "./mempool";
import { ensureChain } from "./mining";

/**
 * Relays a signed transaction from a wallet. Returns its txid, or throws a
 * ConvexError whose `code` says why it was refused ("fee-too-low",
 * "spent", "rbf-fee", ...).
 */
export const broadcast = mutation({
  args: { hex: v.string() },
  handler: async (ctx, { hex }) => {
    await ensureChain(ctx);
    return await acceptTx(ctx, hex, "user");
  },
});
