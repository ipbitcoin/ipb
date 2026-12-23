import { ConvexError } from "convex/values";

import { COINBASE_MATURITY, SATS_PER_BTC } from "../shared/policy";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { trackedBalance } from "./balances";
import { acceptTx } from "./mempool";
import type { Accepted } from "./mempool";
import { faucetKey, signPayment, signTransfer } from "./wallets";
import type { ServerKey } from "./wallets";

/** Payments out of the server's own wallets. */

/** Coins tried per payment: each try signs and verifies a transaction. */
const MAX_TRIES = 10;

/**
 * Coins read per payment: room for the 100 youngest coinbases, which can't
 * be spent yet, and enough mature ones besides.
 */
const COINS_READ = 150;
const COINS_KEPT = 40;

/** Faucet coins too small to be worth moving to another wallet. */
const MIN_MOVED = SATS_PER_BTC / 10;
/** What the faucet keeps for its own claims, whoever else runs low. */
const FAUCET_RESERVE = 100 * SATS_PER_BTC;

/** Whether a refusal only concerns the coin tried, so another may work. */
function coinProblem(error: unknown): boolean {
  if (!(error instanceof ConvexError)) {
    return false;
  }
  const data: unknown = error.data;
  const code =
    typeof data === "object" && data !== null ? Reflect.get(data, "code") : "";
  return code === "too-long-chain" || code === "spent" || code === "immature";
}

/**
 * Spendable coins worth at least `min` sats, confirmed ones first and then
 * the largest. Reading them by value keeps the small coins people send
 * back from crowding out the ones that can pay.
 */
export async function spendableCoins(
  ctx: MutationCtx,
  options: { address: string; min: number; tipHeight: number }
): Promise<Doc<"outputs">[]> {
  const coins = await ctx.db
    .query("outputs")
    .withIndex("by_address_spent_value", (q) =>
      q
        .eq("address", options.address)
        // oxlint-disable-next-line no-useless-undefined -- an index matches a missing field by `undefined`.
        .eq("spentBy", undefined)
        .gte("value", options.min)
    )
    .order("desc")
    .take(COINS_READ);
  const mature = coins
    .filter(
      (coin) =>
        coin.coinbaseHeight === undefined ||
        options.tipHeight + 1 - coin.coinbaseHeight >= COINBASE_MATURITY
    )
    .slice(0, COINS_KEPT);
  const confirmed: Doc<"outputs">[] = [];
  const pending: Doc<"outputs">[] = [];
  for (const coin of mature) {
    const tx = await ctx.db
      .query("txs")
      .withIndex("by_txid", (q) => q.eq("txid", coin.txid))
      .unique();
    (tx?.status === "confirmed" ? confirmed : pending).push(coin);
  }
  return [...confirmed, ...pending];
}

/**
 * Pays `amount` sats from one of `key`'s coins, change back to it. Null
 * when no coin can: the wallet is out, or its coins wait in long
 * unconfirmed chains.
 */
export async function payFrom(
  ctx: MutationCtx,
  payment: {
    key: ServerKey;
    to: string;
    amount: number;
    feeRate: number;
    kind: Doc<"txs">["kind"];
    tipHeight: number;
  }
): Promise<Accepted | null> {
  const { amount, feeRate, key, kind, tipHeight, to } = payment;
  const coins = await spendableCoins(ctx, {
    address: key.address,
    // The payment and its fee, generously sized.
    min: amount + feeRate * 250,
    tipHeight,
  });
  for (const coin of coins.slice(0, MAX_TRIES)) {
    const hex = signPayment(key, coin, to, amount, feeRate);
    if (!hex) {
      continue;
    }
    try {
      return await acceptTx(ctx, hex, kind);
    } catch (error) {
      // Its unconfirmed chain may be too long: try the next coin.
      if (!coinProblem(error)) {
        throw error;
      }
    }
  }
  return null;
}

/**
 * Moves faucet coins to another server wallet, as `count` coins of
 * `value` sats each. False when the faucet can't spare them.
 */
export async function fundFromFaucet(
  ctx: MutationCtx,
  funding: {
    address: string;
    count: number;
    feeRate: number;
    tipHeight: number;
    value: number;
  }
): Promise<boolean> {
  const { address, count, feeRate, tipHeight, value } = funding;
  const faucet = faucetKey();
  const needed = value * count;
  const held = (await trackedBalance(ctx, faucet.address))?.value ?? 0;
  if (held - needed < FAUCET_RESERVE) {
    return false;
  }
  const coins = await spendableCoins(ctx, {
    address: faucet.address,
    min: MIN_MOVED,
    tipHeight,
  });
  const spent: typeof coins = [];
  let total = 0;
  for (const coin of coins) {
    // One small coin over is plenty for the fee.
    if (total >= needed + MIN_MOVED) {
      break;
    }
    spent.push(coin);
    total += coin.value;
  }
  const outputs = Array.from({ length: count }, () => ({ address, value }));
  const hex = signTransfer(faucet, spent, outputs, feeRate);
  if (!hex) {
    return false;
  }
  try {
    await acceptTx(ctx, hex, "faucet");
    return true;
  } catch (error) {
    if (coinProblem(error)) {
      return false;
    }
    throw error;
  }
}
