import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

import { TOKEN_PATTERN } from "../shared/bank";
import { COINBASE_MATURITY } from "../shared/policy";
import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

/** Bevolut's books: accounts, what came in on chain, and refunds. */

/** Deposits one account may have; later ones aren't counted. */
const MAX_DEPOSITS = 500;

/** Accounts are found by their token's hash, so the table holds no secrets. */
export function hashToken(token: string): string {
  return bytesToHex(sha256(utf8ToBytes(token)));
}

export async function findAccount(
  ctx: QueryCtx,
  token: string
): Promise<Doc<"bankAccounts"> | null> {
  if (!TOKEN_PATTERN.test(token)) {
    return null;
  }
  const tokenHash = hashToken(token);
  return await ctx.db
    .query("bankAccounts")
    .withIndex("by_token", (q) => q.eq("tokenHash", tokenHash))
    .unique();
}

export interface Deposit {
  txid: string;
  vout: number;
  sats: number;
  time: number;
  /** Confirmed, and mature if it was mined: part of the balance. */
  credited: boolean;
}

/**
 * Bitcoin sent to the account's address, oldest first. The chain is the
 * record: nothing is copied into the books, so the two can't disagree. The
 * bank never spends these coins (its cold storage, so to speak), so the
 * list only grows.
 */
export async function depositsTo(
  ctx: QueryCtx,
  address: string,
  tipHeight: number
): Promise<Deposit[]> {
  const outputs = await ctx.db
    .query("outputs")
    .withIndex("by_address", (q) => q.eq("address", address))
    .take(MAX_DEPOSITS);
  const deposits: Deposit[] = [];
  for (const output of outputs) {
    const tx = await ctx.db
      .query("txs")
      .withIndex("by_txid", (q) => q.eq("txid", output.txid))
      .unique();
    if (!tx) {
      continue;
    }
    const mature =
      output.coinbaseHeight === undefined ||
      tipHeight + 1 - output.coinbaseHeight >= COINBASE_MATURITY;
    deposits.push({
      credited: tx.status === "confirmed" && mature,
      sats: output.value,
      time: tx.time,
      txid: output.txid,
      vout: output.vout,
    });
  }
  return deposits;
}

/** Bitcoin the account can use: its books plus what arrived on chain. */
export function bitcoinBalance(
  account: Doc<"bankAccounts">,
  deposits: Deposit[]
): number {
  return deposits.reduce(
    (sum, deposit) => sum + (deposit.credited ? deposit.sats : 0),
    account.sats
  );
}

/**
 * The address whose ownership check just passed: a payment of the exact
 * amount asked for arrived after it was asked.
 */
export function passedCheck(
  account: Doc<"bankAccounts">,
  deposits: Deposit[]
): string | null {
  const { check } = account;
  const paid =
    check &&
    deposits.some(
      (deposit) => deposit.sats === check.sats && deposit.time >= check.time
    );
  return paid ? check.address : null;
}

/** Gives a withdrawal back when its transaction leaves the mempool. */
export async function refundWithdrawal(
  ctx: MutationCtx,
  txid: string
): Promise<void> {
  // The newest: a withdrawal tried again can make the same transaction.
  const entry = await ctx.db
    .query("bankEntries")
    .withIndex("by_txid", (q) => q.eq("txid", txid))
    .order("desc")
    .first();
  const account = entry && (await ctx.db.get(entry.account));
  if (!account || entry.failed) {
    return;
  }
  await ctx.db.patch(entry._id, { failed: true });
  // The entry's sats are negative: what left, fees included.
  await ctx.db.patch(account._id, { sats: account.sats - entry.sats });
}
