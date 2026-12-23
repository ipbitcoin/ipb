import { ConvexError } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Settings } from "./settings";

// Convex runtime exposes env vars via process.env inside its V8 isolate.
declare const process: { env: Record<string, string | undefined> };

export function env(name: string): string | undefined {
  return process.env[name];
}

export function assertServiceKey(serviceKey: string): void {
  const expected = env("SERVICE_KEY");
  if (!expected || serviceKey !== expected) {
    throw new Error("Invalid service key");
  }
}

/**
 * Why a request was refused, readable by the apps: `code` picks the
 * translated message, `retryAt` (ms) tells a cooldown when it ends.
 */
export type RejectCode =
  | "already-known"
  | "bad-signature"
  | "bank-account"
  | "bank-amount"
  | "bank-check"
  | "bank-empty"
  | "bank-fee"
  | "bank-frozen"
  | "bank-funds"
  | "bank-no-price"
  | "bank-price"
  | "bank-top-up-limit"
  | "cooldown"
  | "dust"
  | "faucet-busy"
  | "faucet-empty"
  | "faucet-off"
  | "fee-too-low"
  | "immature"
  | "invalid"
  | "invalid-address"
  | "mempool-full"
  | "missing-inputs"
  | "negative-fee"
  | "nonstandard"
  | "not-ready"
  | "pow"
  | "rate-limited"
  | "rbf-fee"
  | "spent"
  | "too-large"
  | "too-long-chain"
  | "too-many-addresses"
  | "too-many-replacements";

export function reject(code: RejectCode, retryAt?: number): never {
  throw new ConvexError(retryAt === undefined ? { code } : { code, retryAt });
}

export async function getChain(ctx: QueryCtx): Promise<Doc<"chain"> | null> {
  return await ctx.db.query("chain").first();
}

export async function requireChain(ctx: QueryCtx): Promise<Doc<"chain">> {
  const chain = await getChain(ctx);
  if (!chain) {
    reject("not-ready");
  }
  return chain;
}

export async function getRound(ctx: QueryCtx): Promise<Doc<"round"> | null> {
  return await ctx.db.query("round").first();
}

export async function requireRound(ctx: QueryCtx): Promise<Doc<"round">> {
  const round = await getRound(ctx);
  if (!round) {
    reject("not-ready");
  }
  return round;
}

export async function getMempoolTotals(
  ctx: QueryCtx
): Promise<Doc<"mempoolTotals"> | null> {
  return await ctx.db.query("mempoolTotals").first();
}

export async function requireMempoolTotals(
  ctx: QueryCtx
): Promise<Doc<"mempoolTotals">> {
  const totals = await getMempoolTotals(ctx);
  if (!totals) {
    reject("not-ready");
  }
  return totals;
}

export async function getTraffic(
  ctx: QueryCtx
): Promise<Doc<"traffic"> | null> {
  return await ctx.db.query("traffic").first();
}

/**
 * Random gap to the next block: exponential like real mining, so blocks
 * bunch up and drag at times, clamped to [min, 5 × mean].
 */
export function drawInterval(settings: Settings): number {
  const mean = settings.meanIntervalSec * 1000;
  const gap = -Math.log(1 - Math.random()) * mean;
  return Math.round(
    Math.min(Math.max(gap, settings.minIntervalSec * 1000), mean * 5)
  );
}

/** Cancels a scheduled function if it hasn't started yet. */
export async function cancelJob(
  ctx: MutationCtx,
  id: Id<"_scheduled_functions"> | undefined
): Promise<void> {
  if (!id) {
    return;
  }
  const job = await ctx.db.system.get(id);
  if (job?.state.kind === "pending") {
    await ctx.scheduler.cancel(id);
  }
}

/** The block a transaction is in, counted from the tip: 1 for the tip. */
export function confirmations(
  tx: { height?: number },
  tipHeight: number
): number {
  return tx.height === undefined ? 0 : tipHeight - tx.height + 1;
}

/** A transaction without its raw hex, for lists. */
export function txSummary(tx: Doc<"txs">) {
  return {
    blockIndex: tx.blockIndex,
    fee: tx.fee,
    feeRate: tx.feeRate,
    height: tx.height,
    inputs: tx.inputs,
    kind: tx.kind,
    outputs: tx.outputs,
    replacedBy: tx.replacedBy,
    status: tx.status,
    time: tx.time,
    txid: tx.txid,
    vsize: tx.vsize,
  };
}

export type TxSummary = ReturnType<typeof txSummary>;
