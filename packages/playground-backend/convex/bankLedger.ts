import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

import { TOKEN_PATTERN } from "../shared/bank";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";

/** Bevolut's books: accounts, what came in on the chain, and refunds. */

/** Addresses an account keeps as checked, newest last. */
const MAX_VERIFIED = 50;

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

interface Payment {
  kind: Doc<"txs">["kind"];
  outputs: { address: string; value: number }[];
  txid: string;
  /** For a coinbase: the height that makes it spendable. */
  matures?: number;
}

/** What a transaction pays to each account, for the few that pay any. */
async function accountsPaid(
  ctx: QueryCtx,
  outputs: Payment["outputs"]
): Promise<{ account: Doc<"bankAccounts">; sats: number }[]> {
  const perAddress = new Map<string, number>();
  for (const { address, value } of outputs) {
    perAddress.set(address, (perAddress.get(address) ?? 0) + value);
  }
  const paid: { account: Doc<"bankAccounts">; sats: number }[] = [];
  for (const [address, sats] of perAddress) {
    const account = await ctx.db
      .query("bankAccounts")
      .withIndex("by_address", (q) => q.eq("address", address))
      .unique();
    if (account) {
      paid.push({ account, sats });
    }
  }
  return paid;
}

/**
 * Notes what a new transaction pays to accounts, to credit once it
 * confirms, and returns how many it pays. The bank never spends these
 * coins: its cold storage, so to speak.
 *
 * Passes an ownership check when the exact amount arrives from a wallet.
 * Like the checks real services do, it can't tell whose wallet: anyone the
 * customer asks can send it. The bank's own payments don't count, or a
 * small withdrawal to oneself would do.
 */
export async function bookDeposits(
  ctx: MutationCtx,
  { kind, matures, outputs, txid }: Payment
): Promise<number> {
  const paid = await accountsPaid(ctx, outputs);
  for (const { account, sats } of paid) {
    await ctx.db.insert("bankDeposits", {
      account: account._id,
      credited: false,
      matures,
      sats,
      time: Date.now(),
      txid,
    });
    const { check } = account;
    if (kind === "user" && check?.sats === sats) {
      await ctx.db.patch(account._id, {
        check: undefined,
        verified: [...account.verified, check.address].slice(-MAX_VERIFIED),
      });
    }
  }
  return paid.length;
}

async function depositsOf(ctx: QueryCtx, txid: string) {
  return await ctx.db
    .query("bankDeposits")
    .withIndex("by_txid", (q) => q.eq("txid", txid))
    .collect();
}

/** Forgets the deposits of a transaction that left the mempool. */
export async function dropDeposits(
  ctx: MutationCtx,
  txid: string
): Promise<void> {
  for (const deposit of await depositsOf(ctx, txid)) {
    await ctx.db.delete(deposit._id);
  }
}

/**
 * Adds to the books what a new block at `height` makes spendable: the
 * deposits in its transactions, and mined coins that just matured.
 */
export async function creditDeposits(
  ctx: MutationCtx,
  txids: string[],
  height: number
): Promise<void> {
  const ready = await ctx.db
    .query("bankDeposits")
    .withIndex("by_credited_matures", (q) =>
      q.eq("credited", false).gte("matures", 0).lte("matures", height)
    )
    .collect();
  for (const txid of txids) {
    ready.push(...(await depositsOf(ctx, txid)));
  }
  const gains = new Map<Id<"bankAccounts">, number>();
  for (const deposit of ready) {
    await ctx.db.patch(deposit._id, { credited: true });
    gains.set(
      deposit.account,
      (gains.get(deposit.account) ?? 0) + deposit.sats
    );
  }
  for (const [id, sats] of gains) {
    const account = await ctx.db.get(id);
    if (account) {
      await ctx.db.patch(id, { sats: account.sats + sats });
    }
  }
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
