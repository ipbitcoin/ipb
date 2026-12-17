import { v } from "convex/values";

import { addressKind, normalizeAddress } from "../shared/address";
import type { Doc } from "./_generated/dataModel";
import { query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { latestPrices } from "./chain";
import { getChain, txSummary } from "./lib";
import type { TxSummary } from "./lib";
import { feeEstimates, projectBlocks } from "./mempool";
import { getSettings } from "./settings";

/** Read-only views for the mempool.space clone. */

function blockSummary(block: Doc<"blocks">) {
  const { _id, _creationTime, ...rest } = block;
  return rest;
}

async function txById(ctx: QueryCtx, txid: string) {
  return await ctx.db
    .query("txs")
    .withIndex("by_txid", (q) => q.eq("txid", txid))
    .unique();
}

/** Dashboard: chain tip, projected and recent blocks, fees, price. */
export const overview = query({
  args: {},
  handler: async (ctx) => {
    const chain = await getChain(ctx);
    if (!chain) {
      return null;
    }
    const settings = await getSettings(ctx);
    const projected = await projectBlocks(ctx, settings);
    const blocks = await ctx.db
      .query("blocks")
      .withIndex("by_height")
      .order("desc")
      .take(8);
    return {
      blocks: blocks.map(blockSummary),
      fees: feeEstimates(projected, settings),
      maxBlockVsize: settings.maxBlockVsize,
      meanIntervalSec: settings.meanIntervalSec,
      mempool: {
        count: chain.mempoolCount,
        fees: chain.mempoolFees,
        vsize: chain.mempoolVsize,
      },
      nextBlockAt: chain.nextBlockAt,
      paused: chain.paused,
      prices: await latestPrices(ctx),
      projected,
      roundShares: chain.roundShares,
      tipHeight: chain.tipHeight,
    };
  },
});

/** Latest transactions and replacements, for the dashboard tables. */
export const latest = query({
  args: {},
  handler: async (ctx) => {
    const txs = await ctx.db
      .query("txs")
      .withIndex("by_time")
      .order("desc")
      .filter((q) => q.neq(q.field("kind"), "coinbase"))
      .take(6);
    const replaced = await ctx.db
      .query("txs")
      .withIndex("by_status_time", (q) => q.eq("status", "replaced"))
      .order("desc")
      .take(6);
    return {
      replacements: replaced.map((tx) => ({
        fee: tx.fee,
        feeRate: tx.feeRate,
        replacedBy: tx.replacedBy,
        time: tx.time,
        txid: tx.txid,
      })),
      txs: txs.map((tx) => ({
        fee: tx.fee,
        feeRate: tx.feeRate,
        status: tx.status,
        time: tx.time,
        txid: tx.txid,
        value: tx.outputs.reduce((sum, output) => sum + output.value, 0),
        vsize: tx.vsize,
      })),
    };
  },
});

/** Blocks newest first, 15 at a time, below `before` when given. */
export const blocks = query({
  args: { before: v.optional(v.number()) },
  handler: async (ctx, { before }) => {
    const rows = await ctx.db
      .query("blocks")
      .withIndex("by_height", (q) =>
        before === undefined ? q : q.lt("height", before)
      )
      .order("desc")
      .take(15);
    return rows.map(blockSummary);
  },
});

/** A block by height or hash, with its neighbours' hashes. */
export const block = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const chain = await getChain(ctx);
    const trimmed = id.trim().toLowerCase();
    const found = /^\d{1,9}$/.test(trimmed)
      ? await ctx.db
          .query("blocks")
          .withIndex("by_height", (q) => q.eq("height", Number(trimmed)))
          .unique()
      : await ctx.db
          .query("blocks")
          .withIndex("by_hash", (q) => q.eq("hash", trimmed))
          .unique();
    if (!found || !chain) {
      return null;
    }
    const next = await ctx.db
      .query("blocks")
      .withIndex("by_height", (q) => q.eq("height", found.height + 1))
      .unique();
    return {
      ...blockSummary(found),
      confirmations: chain.tipHeight - found.height + 1,
      nextHash: next?.hash ?? null,
    };
  },
});

/** A block's transactions in order, 25 after position `after`. */
export const blockTxs = query({
  args: { after: v.optional(v.number()), height: v.number() },
  handler: async (ctx, { after, height }) => {
    const rows = await ctx.db
      .query("txs")
      .withIndex("by_height_index", (q) =>
        after === undefined
          ? q.eq("height", height)
          : q.eq("height", height).gt("blockIndex", after)
      )
      .take(25);
    return rows.map(txSummary);
  },
});

/**
 * One transaction: its raw hex, who spent each output, what it replaced
 * or was replaced by, and where it sits in the mempool.
 */
export const tx = query({
  args: { txid: v.string() },
  handler: async (ctx, args) => {
    const chain = await getChain(ctx);
    const found = await txById(ctx, args.txid.trim().toLowerCase());
    if (!found || !chain) {
      return null;
    }
    const outspends: (string | null)[] = [];
    for (let vout = 0; vout < found.outputs.length; vout += 1) {
      const output = await ctx.db
        .query("outputs")
        .withIndex("by_outpoint", (q) =>
          q.eq("txid", found.txid).eq("vout", vout)
        )
        .unique();
      outspends.push(output?.spentBy ?? null);
    }
    const replaces = await ctx.db
      .query("txs")
      .withIndex("by_replacedBy", (q) => q.eq("replacedBy", found.txid))
      .take(10);

    // Mempool position: vsize ahead of it, as a number of blocks.
    let blocksAhead: number | null = null;
    if (found.status === "mempool") {
      const settings = await getSettings(ctx);
      const ahead = await ctx.db
        .query("txs")
        .withIndex("by_status_feeRate", (q) =>
          q.eq("status", "mempool").gt("feeRate", found.feeRate)
        )
        .take(4000);
      const vsizeAhead = ahead.reduce((sum, other) => sum + other.vsize, 0);
      blocksAhead = Math.floor(vsizeAhead / settings.maxBlockVsize);
    }

    return {
      ...txSummary(found),
      blocksAhead,
      confirmations:
        found.height === undefined ? 0 : chain.tipHeight - found.height + 1,
      hex: found.hex,
      meanIntervalSec: (await getSettings(ctx)).meanIntervalSec,
      nextBlockAt: chain.nextBlockAt,
      outspends,
      replaces: replaces.map((replaced) => ({
        fee: replaced.fee,
        feeRate: replaced.feeRate,
        time: replaced.time,
        txid: replaced.txid,
      })),
      tipHeight: chain.tipHeight,
    };
  },
});

/** An address: balance, totals, coins and latest transactions. */
export const address = query({
  args: { address: v.string() },
  handler: async (ctx, args) => {
    const target = normalizeAddress(args.address);
    const kind = addressKind(target);
    const chain = await getChain(ctx);
    if (!kind || !chain) {
      return null;
    }
    const outputs = await ctx.db
      .query("outputs")
      .withIndex("by_address_spent", (q) => q.eq("address", target))
      .take(1000);

    const txids = new Set<string>();
    let received = 0;
    let sent = 0;
    const utxos: {
      coinbaseHeight?: number;
      txid: string;
      value: number;
      vout: number;
    }[] = [];
    for (const output of outputs) {
      received += output.value;
      txids.add(output.txid);
      if (output.spentBy) {
        sent += output.value;
        txids.add(output.spentBy);
      } else {
        utxos.push({
          coinbaseHeight: output.coinbaseHeight,
          txid: output.txid,
          value: output.value,
          vout: output.vout,
        });
      }
    }

    const txs: TxSummary[] = [];
    for (const txid of txids) {
      const found = await txById(ctx, txid);
      if (
        found &&
        (found.status === "mempool" || found.status === "confirmed")
      ) {
        txs.push(txSummary(found));
      }
    }
    txs.sort((a, b) => b.time - a.time);

    return {
      address: target,
      balance: received - sent,
      kind,
      received,
      sent,
      tipHeight: chain.tipHeight,
      txCount: txs.length,
      txs: txs.slice(0, 50),
      utxos: utxos.slice(0, 100),
    };
  },
});

/** Search box: a height, a block hash, a txid or an address. */
export const resolve = query({
  args: { q: v.string() },
  handler: async (ctx, args) => {
    const q = args.q.trim();
    if (/^\d{1,9}$/.test(q)) {
      return { height: Number(q), kind: "block" as const };
    }
    if (/^[\da-f]{64}$/i.test(q)) {
      const hash = q.toLowerCase();
      if (await txById(ctx, hash)) {
        return { kind: "tx" as const, txid: hash };
      }
      const found = await ctx.db
        .query("blocks")
        .withIndex("by_hash", (index) => index.eq("hash", hash))
        .unique();
      return found ? { height: found.height, kind: "block" as const } : null;
    }
    const target = normalizeAddress(q);
    return addressKind(target)
      ? { address: target, kind: "address" as const }
      : null;
  },
});
