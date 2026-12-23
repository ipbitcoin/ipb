import { hex } from "@scure/base";
import { v } from "convex/values";

import { addressKind, dustLimit } from "../shared/address";
import { blockHash, buildCoinbase, merkleRoot } from "../shared/block";
import type { CoinbaseOutput } from "../shared/block";
import {
  blockRoom,
  blockSubsidy,
  COINBASE_MATURITY,
  MAX_PAYOUTS,
  SATS_PER_BTC,
} from "../shared/policy";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { addMove, applyMoves, trackServerBalances } from "./balances";
import type { BalanceMoves } from "./balances";
import { bookDeposits, creditDeposits } from "./bankLedger";
import {
  cancelJob,
  drawInterval,
  getChain,
  requireChain,
  requireMempoolTotals,
  requireRound,
} from "./lib";
import { DEFAULT_SETTINGS, getSettings } from "./settings";
import type { Settings } from "./settings";
import { botKeys, faucetKey } from "./wallets";

const ZERO_HASH = "0".repeat(64);

/**
 * Bevolut accounts one block may pay, as each is a write. More than any one
 * transaction can (MAX_TX_VSIZE holds about 640 outputs), so none is stuck.
 */
const MAX_BLOCK_DEPOSITS = 1000;

/**
 * The faucet starts with 1,000 BTC in 200 coins, so 200 claims can go out
 * before any of them has to wait for its change to confirm. The traffic
 * bot gets 100 BTC across its addresses.
 */
const FAUCET_PREMINE = { coins: 200, value: 5 * SATS_PER_BTC };
const BOT_PREMINE = { coinsPerAddress: 10, value: 1.25 * SATS_PER_BTC };

/** Schedules the next block at `nextBlockAt`, replacing the round's job. */
export async function scheduleMiner(
  ctx: MutationCtx,
  round: Doc<"round">,
  nextBlockAt: number
): Promise<void> {
  await cancelJob(ctx, round.minerJob);
  const minerJob = await ctx.scheduler.runAt(
    nextBlockAt,
    internal.mining.mine,
    {}
  );
  await ctx.db.patch(round._id, { minerJob, nextBlockAt });
}

/** Block 0: premines the faucet and the bot, starts the mining schedule. */
export async function createGenesis(ctx: MutationCtx): Promise<void> {
  if (!(await ctx.db.query("settings").first())) {
    await ctx.db.insert("settings", DEFAULT_SETTINGS);
  }
  const settings = await getSettings(ctx);
  const faucet = faucetKey().address;
  const outputs: CoinbaseOutput[] = [
    ...Array.from({ length: FAUCET_PREMINE.coins }, () => ({
      address: faucet,
      value: FAUCET_PREMINE.value,
    })),
    ...botKeys().flatMap((bot) =>
      Array.from({ length: BOT_PREMINE.coinsPerAddress }, () => ({
        address: bot.address,
        value: BOT_PREMINE.value,
      }))
    ),
  ];
  // Random bytes make each chain's genesis, and so every txid after it, unique.
  const extraNonce = Uint8Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 256)
  );
  const coinbase = buildCoinbase(0, outputs, extraNonce);
  const now = Date.now();
  const hash = blockHash({
    merkleRoot: coinbase.txid,
    nonce: Math.floor(Math.random() * 2 ** 32),
    prevHash: ZERO_HASH,
    time: now,
  });
  const premined = outputs.reduce((sum, output) => sum + output.value, 0);

  await ctx.db.insert("blocks", {
    feeMax: 0,
    feeMedian: 0,
    feeMin: 0,
    fees: 0,
    hash,
    height: 0,
    miners: 0,
    prevHash: ZERO_HASH,
    subsidy: premined,
    time: now,
    txCount: 1,
    vsize: coinbase.vsize,
  });
  await ctx.db.insert("txs", {
    blockIndex: 0,
    fee: 0,
    feeRate: 0,
    height: 0,
    hex: coinbase.hex,
    inputs: [],
    kind: "coinbase",
    outputs,
    status: "confirmed",
    time: now,
    txid: coinbase.txid,
    vsize: coinbase.vsize,
  });
  // Premined coins skip coinbase maturity: no coinbaseHeight.
  for (const [vout, output] of outputs.entries()) {
    await ctx.db.insert("outputs", { ...output, txid: coinbase.txid, vout });
  }
  await trackServerBalances(ctx);
  await ctx.db.insert("chain", {
    genesisHash: hash,
    paused: false,
    prevHash: ZERO_HASH,
    tipHash: hash,
    tipHeight: 0,
    tipTime: now,
  });
  await ctx.db.insert("mempoolTotals", { count: 0, fees: 0, vsize: 0 });
  await ctx.db.insert("traffic", {});
  const roundId = await ctx.db.insert("round", {
    nextBlockAt: now + drawInterval(settings),
    shares: 0,
  });
  const round = await ctx.db.get(roundId);
  if (round) {
    await scheduleMiner(ctx, round, round.nextBlockAt);
  }
}

/** The chain, created on first use. */
export async function ensureChain(ctx: MutationCtx): Promise<Doc<"chain">> {
  const chain = await getChain(ctx);
  if (chain) {
    return chain;
  }
  await createGenesis(ctx);
  return await requireChain(ctx);
}

/**
 * The chain and its round, created on first use. For the watchdog, the
 * miner and admins: a hot path like a share or a claim reads only the rows
 * it needs, so it doesn't conflict with writes to the others.
 */
export async function ensureRound(
  ctx: MutationCtx
): Promise<{ chain: Doc<"chain">; round: Doc<"round"> }> {
  const chain = await ensureChain(ctx);
  return { chain, round: await requireRound(ctx) };
}

async function txStatus(ctx: QueryCtx, txid: string) {
  const tx = await ctx.db
    .query("txs")
    .withIndex("by_txid", (q) => q.eq("txid", txid))
    .unique();
  return tx?.status;
}

/**
 * Highest fee rate first, a transaction only after its unconfirmed
 * parents, until the block is full. A transaction whose parent left the
 * mempool (expired or replaced) is never ready: its inputs are gone.
 */
async function buildTemplate(
  ctx: QueryCtx,
  settings: Settings
): Promise<Doc<"txs">[]> {
  const candidates = await ctx.db
    .query("txs")
    .withIndex("by_status_feeRate", (q) => q.eq("status", "mempool"))
    .order("desc")
    .take(Math.min(settings.maxBlockTxs * 2, 4000));
  const waiting = new Set(candidates.map((tx) => tx.txid));
  const outsideStatus = new Map<string, string | undefined>();
  const included: Doc<"txs">[] = [];
  const room = blockRoom(settings);
  let vsize = 0;
  let deposits = 0;
  let progress = true;

  while (progress) {
    progress = false;
    for (const tx of candidates) {
      if (!waiting.has(tx.txid)) {
        continue;
      }
      if (included.length >= room.txs) {
        return included;
      }
      const paid = tx.deposits ?? 0;
      if (
        vsize + tx.vsize > room.vsize ||
        deposits + paid > MAX_BLOCK_DEPOSITS
      ) {
        continue;
      }
      let ready = true;
      for (const input of tx.inputs) {
        if (waiting.has(input.txid)) {
          ready = false;
          break;
        }
        const known = included.some((parent) => parent.txid === input.txid);
        if (known) {
          continue;
        }
        if (!outsideStatus.has(input.txid)) {
          outsideStatus.set(input.txid, await txStatus(ctx, input.txid));
        }
        const status = outsideStatus.get(input.txid);
        if (status !== "confirmed") {
          ready = false;
          if (status !== "mempool") {
            waiting.delete(tx.txid);
          }
          break;
        }
      }
      if (ready) {
        included.push(tx);
        waiting.delete(tx.txid);
        vsize += tx.vsize;
        deposits += paid;
        progress = true;
      }
    }
  }
  return included;
}

/**
 * Splits subsidy plus fees: the faucet keeps its cut, browser miners share
 * the rest by shares submitted. The biggest MAX_PAYOUTS contributors are
 * paid; smaller slices and payouts below dust go to the faucet. With no
 * shares, it all goes to the faucet.
 */
function splitReward(
  reward: number,
  shares: Doc<"shares">[],
  cutPct: number,
  faucet: string
): { outputs: CoinbaseOutput[]; miners: number } {
  if (shares.length === 0) {
    return { miners: 0, outputs: [{ address: faucet, value: reward }] };
  }
  const perAddress = new Map<string, number>();
  for (const share of shares) {
    perAddress.set(share.address, (perAddress.get(share.address) ?? 0) + 1);
  }
  const pool = reward - Math.floor((reward * cutPct) / 100);
  const payouts: CoinbaseOutput[] = [];
  const biggest = [...perAddress].toSorted((a, b) => b[1] - a[1]);
  for (const [address, count] of biggest.slice(0, MAX_PAYOUTS)) {
    const kind = addressKind(address);
    const value = Math.floor((pool * count) / shares.length);
    if (kind && value >= dustLimit(kind)) {
      payouts.push({ address, value });
    }
  }
  const rest = reward - payouts.reduce((sum, payout) => sum + payout.value, 0);
  const [first, ...others] = payouts;
  // A faucet output below dust (no cut, only rounding left) goes to a miner.
  if (first && rest < dustLimit("wpkh")) {
    return {
      miners: payouts.length,
      outputs: [{ ...first, value: first.value + rest }, ...others],
    };
  }
  return {
    miners: payouts.length,
    outputs: [{ address: faucet, value: rest }, ...payouts],
  };
}

/** Mines one block on the current tip and schedules the next. */
export async function mineBlock(ctx: MutationCtx): Promise<void> {
  const chain = await requireChain(ctx);
  const round = await requireRound(ctx);
  const totals = await requireMempoolTotals(ctx);
  const settings = await getSettings(ctx);
  const included = await buildTemplate(ctx, settings);
  const height = chain.tipHeight + 1;
  const now = Date.now();
  const fees = included.reduce((sum, tx) => sum + tx.fee, 0);
  const subsidy = blockSubsidy(height);
  const shares = await ctx.db
    .query("shares")
    .withIndex("by_tip_address", (q) => q.eq("tipHash", chain.tipHash))
    .collect();
  const { outputs, miners } = splitReward(
    subsidy + fees,
    shares,
    settings.faucetCutPct,
    faucetKey().address
  );
  const coinbase = buildCoinbase(height, outputs, hex.decode(chain.tipHash));
  const hash = blockHash({
    merkleRoot: merkleRoot([coinbase.txid, ...included.map((tx) => tx.txid)]),
    nonce: Math.floor(Math.random() * 2 ** 32),
    prevHash: chain.tipHash,
    time: now,
  });
  const rates = included.map((tx) => tx.feeRate).toSorted((a, b) => a - b);
  const vsize = included.reduce((sum, tx) => sum + tx.vsize, coinbase.vsize);

  await ctx.db.insert("blocks", {
    feeMax: rates.at(-1) ?? 0,
    feeMedian: rates[Math.floor(rates.length / 2)] ?? 0,
    feeMin: rates[0] ?? 0,
    fees,
    hash,
    height,
    miners,
    prevHash: chain.tipHash,
    subsidy,
    time: now,
    txCount: included.length + 1,
    vsize,
  });
  await ctx.db.insert("txs", {
    blockIndex: 0,
    fee: 0,
    feeRate: 0,
    height,
    hex: coinbase.hex,
    inputs: [],
    kind: "coinbase",
    outputs,
    status: "confirmed",
    time: now,
    txid: coinbase.txid,
    vsize: coinbase.vsize,
  });
  const moves: BalanceMoves = new Map();
  for (const [vout, output] of outputs.entries()) {
    await ctx.db.insert("outputs", {
      ...output,
      coinbaseHeight: height,
      txid: coinbase.txid,
      vout,
    });
    addMove(moves, output.address, output.value);
  }
  await applyMoves(ctx, moves);
  for (const [index, tx] of included.entries()) {
    await ctx.db.patch(tx._id, {
      blockIndex: index + 1,
      height,
      status: "confirmed",
    });
  }
  await bookDeposits(ctx, {
    kind: "coinbase",
    // Spendable by the block after this one.
    matures: height + COINBASE_MATURITY - 1,
    outputs,
    txid: coinbase.txid,
  });
  await creditDeposits(
    ctx,
    included.filter((tx) => tx.deposits).map((tx) => tx.txid),
    height
  );
  for (const share of shares) {
    await ctx.db.delete(share._id);
  }

  await ctx.db.patch(chain._id, {
    prevHash: chain.tipHash,
    tipHash: hash,
    tipHeight: height,
    tipTime: now,
  });
  await ctx.db.patch(totals._id, {
    count: Math.max(0, totals.count - included.length),
    fees: Math.max(0, totals.fees - fees),
    vsize: Math.max(0, totals.vsize - (vsize - coinbase.vsize)),
  });
  await ctx.db.patch(round._id, { shares: 0 });
  await scheduleMiner(ctx, round, now + drawInterval(settings));
}

/**
 * Scheduled at `nextBlockAt`; does nothing if paused or rescheduled.
 * `force` (from the CLI: `convex run mining:mine '{"force":true}'`) mines
 * at once, paused or not.
 */
export const mine = internalMutation({
  args: { force: v.optional(v.boolean()) },
  handler: async (ctx, { force }) => {
    const chain = await getChain(ctx);
    if (!chain) {
      await createGenesis(ctx);
      return;
    }
    if (chain.resetting) {
      return;
    }
    const round = await requireRound(ctx);
    // A little early is fine: scheduled jobs fire close to their time.
    if (!force && (chain.paused || Date.now() < round.nextBlockAt - 500)) {
      return;
    }
    await mineBlock(ctx);
  },
});

/**
 * Every minute: creates the chain if there is none, mines a block whose
 * job went missing, and puts the schedule back. Also starts tracking the
 * server balances a chain from before them lacks.
 */
export const watchdog = internalMutation({
  args: {},
  handler: async (ctx) => {
    const chain = await getChain(ctx);
    if (!chain) {
      await createGenesis(ctx);
      return;
    }
    if (chain.resetting) {
      return;
    }
    await trackServerBalances(ctx);
    if (chain.paused) {
      return;
    }
    const round = await requireRound(ctx);
    if (Date.now() > round.nextBlockAt + 15_000) {
      await mineBlock(ctx);
      return;
    }
    const job = round.minerJob ? await ctx.db.system.get(round.minerJob) : null;
    if (job?.state.kind !== "pending") {
      await scheduleMiner(ctx, round, round.nextBlockAt);
    }
  },
});
