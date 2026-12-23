import { v } from "convex/values";

import { addressKind, normalizeAddress } from "../shared/address";
import { blockRoom } from "../shared/policy";
import type { Doc } from "./_generated/dataModel";
import { query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { trackedBalance } from "./balances";
import { latestPrices } from "./chain";
import { getChain, getMempoolTotals, getRound, txSummary } from "./lib";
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
    const round = await getRound(ctx);
    const totals = await getMempoolTotals(ctx);
    if (!chain || !round || !totals) {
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
      fees: feeEstimates(projected),
      maxBlockVsize: settings.maxBlockVsize,
      meanIntervalSec: settings.meanIntervalSec,
      mempool: {
        count: totals.count,
        fees: totals.fees,
        vsize: totals.vsize,
      },
      nextBlockAt: round.nextBlockAt,
      paused: chain.paused,
      prices: await latestPrices(ctx),
      projected,
      roundShares: round.shares,
      tipHeight: chain.tipHeight,
    };
  },
});

/** Transaction kinds the dashboard lists: all but coinbases. */
const LISTED_KINDS = ["user", "faucet", "bank", "bot"] as const;
const LATEST_COUNT = 6;

/** Latest transactions and replacements, for the dashboard tables. */
export const latest = query({
  args: {},
  handler: async (ctx) => {
    // The newest few of each kind, merged: an index read per kind instead
    // of a scan that walks past every coinbase on a quiet chain.
    const perKind = await Promise.all(
      LISTED_KINDS.map((kind) =>
        ctx.db
          .query("txs")
          .withIndex("by_kind_time", (q) => q.eq("kind", kind))
          .order("desc")
          .take(LATEST_COUNT)
      )
    );
    const txs = perKind
      .flat()
      .toSorted((a, b) => b.time - a.time || b._creationTime - a._creationTime)
      .slice(0, LATEST_COUNT);
    const replaced = await ctx.db
      .query("txs")
      .withIndex("by_status_time", (q) => q.eq("status", "replaced"))
      .order("desc")
      .take(LATEST_COUNT);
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

    // Mempool position: vsize ahead of it, as a number of blocks. Only a
    // mempool transaction reads the round, so a confirmed one's page doesn't
    // rerun on every share.
    let blocksAhead: number | null = null;
    let nextBlockAt: number | null = null;
    if (found.status === "mempool") {
      const settings = await getSettings(ctx);
      const ahead = await ctx.db
        .query("txs")
        .withIndex("by_status_feeRate", (q) =>
          q.eq("status", "mempool").gt("feeRate", found.feeRate)
        )
        .take(4000);
      const vsizeAhead = ahead.reduce((sum, other) => sum + other.vsize, 0);
      blocksAhead = Math.floor(vsizeAhead / blockRoom(settings).vsize);
      nextBlockAt = (await getRound(ctx))?.nextBlockAt ?? null;
    }

    return {
      ...txSummary(found),
      blocksAhead,
      confirmations:
        found.height === undefined ? 0 : chain.tipHeight - found.height + 1,
      hex: found.hex,
      meanIntervalSec: (await getSettings(ctx)).meanIntervalSec,
      nextBlockAt,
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

/** Coins added up for one address; the faucet has far more. */
const MAX_ADDRESS_COINS = 1000;

/**
 * An address: balance, totals, coins and latest transactions. With more
 * coins than can be added up, only its newest are read: `totals` is null,
 * and so is the balance unless the server keeps it.
 */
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
      .withIndex("by_address", (q) => q.eq("address", target))
      .order("desc")
      .take(MAX_ADDRESS_COINS + 1);
    const partial = outputs.length > MAX_ADDRESS_COINS;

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
      balance: partial
        ? ((await trackedBalance(ctx, target))?.value ?? null)
        : received - sent,
      kind,
      tipHeight: chain.tipHeight,
      totals: partial
        ? null
        : { received, sent, txCount: txs.length, utxoCount: utxos.length },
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
