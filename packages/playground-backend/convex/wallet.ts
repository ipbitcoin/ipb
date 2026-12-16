import { v } from "convex/values";

import { normalizeAddress } from "../shared/address";
import { query } from "./_generated/server";
import { getChain, txSummary } from "./lib";
import type { TxSummary } from "./lib";

const MAX_ADDRESSES = 200;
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
    const addresses = [...new Set(args.addresses.map(normalizeAddress))].slice(
      0,
      MAX_ADDRESSES
    );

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

    const txs: TxSummary[] = [];
    for (const txid of txids) {
      const tx = await ctx.db
        .query("txs")
        .withIndex("by_txid", (q) => q.eq("txid", txid))
        .unique();
      if (tx && (tx.status === "mempool" || tx.status === "confirmed")) {
        txs.push(txSummary(tx));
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
