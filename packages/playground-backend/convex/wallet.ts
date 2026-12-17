import { v } from "convex/values";

import { normalizeAddress } from "../shared/address";
import { query } from "./_generated/server";
import { getChain, reject, txSummary } from "./lib";
import type { TxSummary } from "./lib";

/** Far beyond what a playground wallet uses, with the gap limit on both chains. */
const MAX_ADDRESSES = 1000;
const MAX_OUTPUTS_PER_ADDRESS = 500;

/**
 * Everything a wallet needs about its addresses, live: unspent coins and
 * every mempool or confirmed transaction touching them. Wallets derive
 * addresses from the seed in the browser and only ever send addresses.
 */
export const sync = query({
  args: { addresses: v.array(v.string()) },
  handler: async (ctx, args) => {
    const chain = await getChain(ctx);
    if (!chain) {
      return null;
    }
    const addresses = [...new Set(args.addresses.map(normalizeAddress))];
    // Refuse rather than drop some: a wallet missing coins would reuse
    // addresses and show the wrong balance.
    if (addresses.length > MAX_ADDRESSES) {
      reject("too-many-addresses");
    }

    const utxos: {
      address: string;
      coinbaseHeight?: number;
      txid: string;
      value: number;
      vout: number;
    }[] = [];
    const txids = new Set<string>();
    for (const address of addresses) {
      const outputs = await ctx.db
        .query("outputs")
        .withIndex("by_address_spent", (q) => q.eq("address", address))
        .take(MAX_OUTPUTS_PER_ADDRESS);
      for (const output of outputs) {
        txids.add(output.txid);
        if (output.spentBy) {
          txids.add(output.spentBy);
        } else {
          utxos.push({
            address: output.address,
            coinbaseHeight: output.coinbaseHeight,
            txid: output.txid,
            value: output.value,
            vout: output.vout,
          });
        }
      }
    }

    const txs: (TxSummary & { hasChildren: boolean })[] = [];
    for (const txid of txids) {
      const tx = await ctx.db
        .query("txs")
        .withIndex("by_txid", (q) => q.eq("txid", txid))
        .unique();
      if (tx?.status === "confirmed") {
        txs.push({ ...txSummary(tx), hasChildren: false });
      } else if (tx?.status === "mempool") {
        // A replacement would also evict anything spending its outputs,
        // other people's payments included, so wallets don't offer one.
        let hasChildren = false;
        for (
          let vout = 0;
          vout < tx.outputs.length && !hasChildren;
          vout += 1
        ) {
          const output = await ctx.db
            .query("outputs")
            .withIndex("by_outpoint", (q) =>
              q.eq("txid", txid).eq("vout", vout)
            )
            .unique();
          hasChildren = Boolean(output?.spentBy);
        }
        txs.push({ ...txSummary(tx), hasChildren });
      }
    }

    return {
      genesisHash: chain.genesisHash,
      tipHeight: chain.tipHeight,
      txs,
      utxos,
    };
  },
});
