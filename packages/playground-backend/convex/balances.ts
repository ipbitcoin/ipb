import type { Doc } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { SERVER_ADDRESSES, serverAddresses } from "./wallets";

/**
 * Running balances of the server's own wallets. The faucet gets a coin in
 * every block, so within days it holds more than a query can add up.
 */

export async function trackedBalance(
  ctx: QueryCtx,
  address: string
): Promise<Doc<"balances"> | null> {
  return await ctx.db
    .query("balances")
    .withIndex("by_address", (q) => q.eq("address", address))
    .unique();
}

/**
 * Starts tracking the server addresses that aren't yet, from the coins
 * they hold at this moment. Does nothing once they all are.
 */
export async function trackServerBalances(ctx: MutationCtx): Promise<void> {
  const rows = await ctx.db.query("balances").collect();
  if (rows.length === SERVER_ADDRESSES) {
    return;
  }
  const tracked = new Set(rows.map((row) => row.address));
  for (const address of serverAddresses()) {
    if (tracked.has(address)) {
      continue;
    }
    let value = 0;
    const coins = ctx.db.query("outputs").withIndex("by_address_spent", (q) =>
      // oxlint-disable-next-line no-useless-undefined -- an index matches a missing field by `undefined`.
      q.eq("address", address).eq("spentBy", undefined)
    );
    for await (const coin of coins) {
      value += coin.value;
    }
    await ctx.db.insert("balances", { address, value });
  }
}

/** Coins gained and lost, by address, collected before writing them once. */
export type BalanceMoves = Map<string, number>;

export function addMove(
  moves: BalanceMoves,
  address: string,
  value: number
): void {
  moves.set(address, (moves.get(address) ?? 0) + value);
}

/** Applies the moves that touch a tracked address. */
export async function applyMoves(
  ctx: MutationCtx,
  moves: BalanceMoves
): Promise<void> {
  // A dozen rows at most: one read, however many addresses moved.
  for (const row of await ctx.db.query("balances").collect()) {
    const change = moves.get(row.address);
    if (change) {
      await ctx.db.patch(row._id, { value: row.value + change });
    }
  }
}
