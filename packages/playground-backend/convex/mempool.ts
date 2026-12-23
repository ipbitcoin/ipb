import { hex } from "@scure/base";
import { Transaction } from "@scure/btc-signer";

import { addressKind, dustLimit, scriptAddress } from "../shared/address";
import {
  blockRoom,
  COINBASE_MATURITY,
  INCREMENTAL_RELAY_FEE_RATE,
  MAX_ANCESTORS,
  MAX_REPLACEMENTS,
  MAX_TX_VSIZE,
  MEMPOOL_EXPIRY_MS,
  MEMPOOL_MAX_VSIZE,
  MIN_RELAY_FEE_RATE,
} from "../shared/policy";
import { verifyP2wpkhInput } from "../shared/verify";
import type { Doc } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { addMove, applyMoves } from "./balances";
import type { BalanceMoves } from "./balances";
import { bookDeposits, dropDeposits, refundWithdrawal } from "./bankLedger";
import {
  getMempoolTotals,
  reject,
  requireChain,
  requireMempoolTotals,
} from "./lib";
import type { Settings } from "./settings";

type TxKind = Doc<"txs">["kind"];

async function txById(ctx: QueryCtx, txid: string) {
  return await ctx.db
    .query("txs")
    .withIndex("by_txid", (q) => q.eq("txid", txid))
    .unique();
}

async function outputAt(ctx: QueryCtx, txid: string, vout: number) {
  return await ctx.db
    .query("outputs")
    .withIndex("by_outpoint", (q) => q.eq("txid", txid).eq("vout", vout))
    .unique();
}

/**
 * `roots` plus every mempool transaction spending their outputs,
 * recursively. Stops once it has found more than `limit`, so callers that
 * refuse above a limit don't walk further than they need.
 */
async function withDescendants(
  ctx: QueryCtx,
  roots: Doc<"txs">[],
  limit: number
): Promise<Map<string, Doc<"txs">>> {
  const found = new Map(roots.map((tx) => [tx.txid, tx]));
  const queue = [...roots];
  while (queue.length > 0 && found.size <= limit) {
    const tx = queue.shift();
    if (!tx) {
      break;
    }
    for (let vout = 0; vout < tx.outputs.length; vout += 1) {
      const output = await outputAt(ctx, tx.txid, vout);
      if (!output?.spentBy || found.has(output.spentBy)) {
        continue;
      }
      const child = await txById(ctx, output.spentBy);
      if (child?.status === "mempool") {
        found.set(child.txid, child);
        queue.push(child);
      }
    }
  }
  return found;
}

/** Unconfirmed ancestors of a transaction spending `parents`, itself counted. */
async function ancestorCount(
  ctx: QueryCtx,
  parents: string[],
  ignore: Set<string>
): Promise<number> {
  const seen = new Set<string>();
  const queue = [...parents];
  while (queue.length > 0 && seen.size < MAX_ANCESTORS) {
    const txid = queue.shift();
    if (!txid || seen.has(txid) || ignore.has(txid)) {
      continue;
    }
    const tx = await txById(ctx, txid);
    if (tx?.status !== "mempool") {
      continue;
    }
    seen.add(txid);
    queue.push(...tx.inputs.map((input) => input.txid));
  }
  return seen.size + 1;
}

/**
 * Takes transactions out of the mempool: their outputs disappear and the
 * coins they spent are unspent again. Replaced and expired transactions
 * stay on record so explorers can show what happened.
 */
export async function evict(
  ctx: MutationCtx,
  txs: Iterable<Doc<"txs">>,
  status: "replaced" | "expired",
  replacedBy?: string
): Promise<void> {
  let count = 0;
  let vsize = 0;
  let fees = 0;
  const moves: BalanceMoves = new Map();
  for (const tx of txs) {
    await ctx.db.patch(tx._id, { replacedBy, status });
    for (const input of tx.inputs) {
      const spent = await outputAt(ctx, input.txid, input.vout);
      if (spent?.spentBy === tx.txid) {
        await ctx.db.patch(spent._id, { spentBy: undefined });
        addMove(moves, spent.address, spent.value);
      }
    }
    for (let vout = 0; vout < tx.outputs.length; vout += 1) {
      const output = await outputAt(ctx, tx.txid, vout);
      if (output) {
        await ctx.db.delete(output._id);
        if (!output.spentBy) {
          addMove(moves, output.address, -output.value);
        }
      }
    }
    if (tx.kind === "bank") {
      await refundWithdrawal(ctx, tx.txid);
    }
    if (tx.deposits) {
      await dropDeposits(ctx, tx.txid);
    }
    count += 1;
    vsize += tx.vsize;
    fees += tx.fee;
  }
  await applyMoves(ctx, moves);
  const totals = await getMempoolTotals(ctx);
  if (totals && count > 0) {
    await ctx.db.patch(totals._id, {
      count: Math.max(0, totals.count - count),
      fees: Math.max(0, totals.fees - fees),
      vsize: Math.max(0, totals.vsize - vsize),
    });
  }
}

/**
 * A full mempool makes room for a newcomer by dropping its cheapest
 * transactions, with their descendants, if the newcomer pays a higher fee
 * rate than each of them. Refuses with "mempool-full" otherwise.
 */
async function makeRoom(
  ctx: QueryCtx,
  incoming: {
    vsize: number;
    feeRate: number;
    evicted: Map<string, Doc<"txs">>;
    parents: Set<string>;
  }
): Promise<Map<string, Doc<"txs">>> {
  const totals = await requireMempoolTotals(ctx);
  let freed = 0;
  for (const tx of incoming.evicted.values()) {
    freed += tx.vsize;
  }
  let excess = totals.vsize - freed + incoming.vsize - MEMPOOL_MAX_VSIZE;
  const trimmed = new Map<string, Doc<"txs">>();
  if (excess <= 0) {
    return trimmed;
  }
  const cheapest = await ctx.db
    .query("txs")
    .withIndex("by_status_feeRate", (q) => q.eq("status", "mempool"))
    .order("asc")
    .take(100);
  for (const tx of cheapest) {
    if (excess <= 0) {
      break;
    }
    if (trimmed.has(tx.txid) || incoming.evicted.has(tx.txid)) {
      continue;
    }
    if (tx.feeRate + INCREMENTAL_RELAY_FEE_RATE > incoming.feeRate) {
      reject("mempool-full");
    }
    const family = await withDescendants(ctx, [tx], MAX_REPLACEMENTS);
    for (const member of family.values()) {
      if (incoming.parents.has(member.txid)) {
        reject("mempool-full");
      }
      if (!trimmed.has(member.txid) && !incoming.evicted.has(member.txid)) {
        trimmed.set(member.txid, member);
        excess -= member.vsize;
      }
    }
  }
  if (excess > 0) {
    reject("mempool-full");
  }
  return trimmed;
}

export interface Accepted {
  /** The address of its first input. */
  from: string;
  txid: string;
  fee: number;
  vsize: number;
}

/**
 * Validates a signed transaction against the UTXO set and relay policy,
 * applies full-RBF replacement, and adds it to the mempool. Throws a
 * ConvexError with a `code` when it's refused.
 */
export async function acceptTx(
  ctx: MutationCtx,
  rawHex: string,
  kind: TxKind
): Promise<Accepted> {
  const chain = await requireChain(ctx);
  if (chain.resetting) {
    reject("not-ready");
  }

  if (rawHex.length > MAX_TX_VSIZE * 8 || !/^[\da-f]+$/i.test(rawHex)) {
    reject("invalid");
  }
  let tx: Transaction;
  try {
    tx = Transaction.fromRaw(hex.decode(rawHex.toLowerCase()), {
      allowUnknownOutputs: true,
    });
  } catch {
    return reject("invalid");
  }
  if (tx.inputsLength === 0 || tx.outputsLength === 0) {
    reject("invalid");
  }
  const { vsize } = tx;
  if (vsize > MAX_TX_VSIZE) {
    reject("too-large");
  }
  const txid = tx.id;
  const existing = await txById(ctx, txid);
  if (
    existing &&
    (existing.status === "mempool" || existing.status === "confirmed")
  ) {
    reject("already-known");
  }
  // Bevolut gave this one back to its customer. Only the bank may send it
  // again, or anyone could have it pay twice.
  if (existing?.kind === "bank" && kind !== "bank") {
    reject("already-known");
  }

  // Inputs: each must be an existing P2WPKH coin, signed by its key.
  const inputs: Doc<"txs">["inputs"] = [];
  const spentOutputs: Doc<"outputs">[] = [];
  const conflicts = new Map<string, Doc<"txs">>();
  const outpoints = new Set<string>();
  for (let index = 0; index < tx.inputsLength; index += 1) {
    const input = tx.getInput(index);
    if (!input.txid || input.index === undefined) {
      reject("invalid");
    }
    // P2WPKH spends carry everything in the witness. A scriptSig would let
    // anyone change the txid without touching the signature.
    if (input.finalScriptSig && input.finalScriptSig.length > 0) {
      reject("nonstandard");
    }
    const prevTxid = hex.encode(input.txid);
    const outpoint = `${prevTxid}:${input.index}`;
    if (outpoints.has(outpoint)) {
      reject("invalid");
    }
    outpoints.add(outpoint);

    const coin = await outputAt(ctx, prevTxid, input.index);
    if (!coin) {
      reject("missing-inputs");
    }
    if (addressKind(coin.address) !== "wpkh") {
      reject("nonstandard");
    }
    if (
      coin.coinbaseHeight !== undefined &&
      chain.tipHeight + 1 - coin.coinbaseHeight < COINBASE_MATURITY
    ) {
      reject("immature");
    }
    if (coin.spentBy) {
      const spender = await txById(ctx, coin.spentBy);
      if (spender?.status === "confirmed") {
        reject("spent");
      }
      if (spender?.status === "mempool") {
        conflicts.set(spender.txid, spender);
      }
    }
    if (!verifyP2wpkhInput(tx, index, coin.address, coin.value)) {
      reject("bad-signature");
    }
    inputs.push({
      address: coin.address,
      txid: prevTxid,
      value: coin.value,
      vout: input.index,
    });
    spentOutputs.push(coin);
  }

  // Outputs: standard addresses only, nothing below dust.
  const outputs: Doc<"txs">["outputs"] = [];
  for (let index = 0; index < tx.outputsLength; index += 1) {
    const output = tx.getOutput(index);
    const paid = output.script ? scriptAddress(output.script) : null;
    if (!paid || output.amount === undefined) {
      reject("nonstandard");
    }
    const value = Number(output.amount);
    if (value < dustLimit(paid.kind)) {
      reject("dust");
    }
    outputs.push({ address: paid.address, value });
  }

  const inputSum = inputs.reduce((sum, input) => sum + input.value, 0);
  const outputSum = outputs.reduce((sum, output) => sum + output.value, 0);
  const fee = inputSum - outputSum;
  if (fee < 0) {
    reject("negative-fee");
  }
  const feeRate = fee / vsize;
  if (feeRate < MIN_RELAY_FEE_RATE) {
    reject("fee-too-low");
  }

  // Full RBF: a higher fee rate than each direct conflict, and enough
  // absolute fee to pay for everything evicted plus its own relay.
  let evicted = new Map<string, Doc<"txs">>();
  if (conflicts.size > 0) {
    evicted = await withDescendants(
      ctx,
      [...conflicts.values()],
      MAX_REPLACEMENTS
    );
    if (evicted.size > MAX_REPLACEMENTS) {
      reject("too-many-replacements");
    }
    if (inputs.some((input) => evicted.has(input.txid))) {
      reject("invalid");
    }
    const evictedFees = [...evicted.values()].reduce(
      (sum, replaced) => sum + replaced.fee,
      0
    );
    const outbids = [...conflicts.values()].every(
      (conflict) => feeRate > conflict.feeRate
    );
    if (!outbids || fee < evictedFees + INCREMENTAL_RELAY_FEE_RATE * vsize) {
      reject("rbf-fee");
    }
  }

  const ancestors = await ancestorCount(
    ctx,
    inputs.map((input) => input.txid),
    new Set(evicted.keys())
  );
  if (ancestors > MAX_ANCESTORS) {
    reject("too-long-chain");
  }

  const trimmed = await makeRoom(ctx, {
    evicted,
    feeRate,
    parents: new Set(inputs.map((input) => input.txid)),
    vsize,
  });

  // Accepted.
  if (existing) {
    await ctx.db.delete(existing._id);
  }
  if (evicted.size > 0) {
    await evict(ctx, evicted.values(), "replaced", txid);
  }
  if (trimmed.size > 0) {
    await evict(ctx, trimmed.values(), "expired");
  }
  const deposits = await bookDeposits(ctx, { kind, outputs, txid });
  const now = Date.now();
  await ctx.db.insert("txs", {
    deposits: deposits || undefined,
    fee,
    feeRate,
    hex: rawHex.toLowerCase(),
    inputs,
    kind,
    outputs,
    status: "mempool",
    time: now,
    txid,
    vsize,
  });
  const moves: BalanceMoves = new Map();
  for (const [vout, output] of outputs.entries()) {
    await ctx.db.insert("outputs", {
      address: output.address,
      txid,
      value: output.value,
      vout,
    });
    addMove(moves, output.address, output.value);
  }
  for (const coin of spentOutputs) {
    await ctx.db.patch(coin._id, { spentBy: txid });
    addMove(moves, coin.address, -coin.value);
  }
  await applyMoves(ctx, moves);
  const totals = await requireMempoolTotals(ctx);
  await ctx.db.patch(totals._id, {
    count: totals.count + 1,
    fees: totals.fees + fee,
    vsize: totals.vsize + vsize,
  });
  return { fee, from: inputs[0]?.address ?? "", txid, vsize };
}

export interface ProjectedBlock {
  txCount: number;
  vsize: number;
  fees: number;
  feeMin: number;
  feeMedian: number;
  feeMax: number;
  /** No room left: getting in takes outbidding its cheapest transaction. */
  full: boolean;
}

export interface FeeEstimates {
  /** sat/vB for the next block. */
  high: number;
  /** Within about 3 blocks. */
  medium: number;
  /** Within about 6 blocks. */
  low: number;
  none: number;
}

/** How far down the mempool projections look. */
const PROJECTION_DEPTH = 4000;
const PROJECTED_BLOCKS = 8;

/**
 * The mempool as the next blocks would take it: highest fee rate first,
 * packed into the room each block has beside its coinbase. The last block
 * also holds whatever doesn't fit in the others.
 */
export async function projectBlocks(
  ctx: QueryCtx,
  settings: Settings
): Promise<ProjectedBlock[]> {
  const txs = await ctx.db
    .query("txs")
    .withIndex("by_status_feeRate", (q) => q.eq("status", "mempool"))
    .order("desc")
    .take(PROJECTION_DEPTH);

  interface Draft {
    fees: number;
    rates: number[];
    vsize: number;
  }
  const room = blockRoom(settings);
  const blocks: Draft[] = [];
  let current: Draft = { fees: 0, rates: [], vsize: 0 };
  for (const tx of txs) {
    const full =
      current.vsize + tx.vsize > room.vsize || current.rates.length >= room.txs;
    if (full && blocks.length < PROJECTED_BLOCKS - 1) {
      blocks.push(current);
      current = { fees: 0, rates: [], vsize: 0 };
    }
    current.rates.push(tx.feeRate);
    current.vsize += tx.vsize;
    current.fees += tx.fee;
  }
  if (current.rates.length > 0) {
    blocks.push(current);
  }

  return blocks.map((block, index) => {
    const ascending = block.rates.toSorted((a, b) => a - b);
    return {
      feeMax: ascending.at(-1) ?? 0,
      feeMedian: ascending[Math.floor(ascending.length / 2)] ?? 0,
      feeMin: ascending[0] ?? 0,
      fees: block.fees,
      full:
        index < blocks.length - 1 ||
        block.vsize >= room.vsize * 0.95 ||
        block.rates.length >= room.txs,
      txCount: block.rates.length,
      vsize: block.vsize,
    };
  });
}

/**
 * The rate that gets into projected block `index`: above its cheapest
 * transaction if it's full, the relay minimum otherwise.
 */
export function feeEstimates(blocks: ProjectedBlock[]): FeeEstimates {
  const needed = (index: number) => {
    const block = blocks[index];
    return block?.full ? Math.ceil(block.feeMin + 0.01) : MIN_RELAY_FEE_RATE;
  };
  const low = needed(5);
  const medium = Math.max(needed(2), low);
  const high = Math.max(needed(0), medium);
  return { high, low, medium, none: MIN_RELAY_FEE_RATE };
}

/**
 * Mempool transactions older than two weeks leave with their descendants,
 * as in Bitcoin Core: a few families per run, each walked in full.
 */
export const expire = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query("txs")
      .withIndex("by_status_time", (q) =>
        q.eq("status", "mempool").lt("time", Date.now() - MEMPOOL_EXPIRY_MS)
      )
      .take(20);
    const gone = new Set<string>();
    for (const root of old) {
      if (gone.has(root.txid)) {
        continue;
      }
      const family = await withDescendants(ctx, [root], 1000);
      const leaving = [...family.values()].filter((tx) => !gone.has(tx.txid));
      await evict(ctx, leaving, "expired");
      for (const tx of leaving) {
        gone.add(tx.txid);
      }
    }
  },
});
