import { v } from "convex/values";

import { addressKind, dustLimit, normalizeAddress } from "../shared/address";
import {
  bankChallenge,
  ibanOf,
  MAX_WITHDRAWAL,
  MIN_TOP_UP,
  MIN_WITHDRAWAL,
  needsOwnershipCheck,
  PRICE_TOLERANCE,
  quoteTrade,
  TOKEN_PATTERN,
  TOP_UP_DAY_MS,
  topUpLeft,
  withdrawalFees,
} from "../shared/bank";
import type { TopUpTerms } from "../shared/bank";
import { SATS_PER_BTC } from "../shared/policy";
import { meetsTarget } from "../shared/pow";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import {
  bitcoinBalance,
  depositsTo,
  findAccount,
  hashToken,
  passedCheck,
} from "./bankLedger";
import type { Deposit } from "./bankLedger";
import { latestPrices } from "./chain";
import { getChain, reject, requireChain } from "./lib";
import { feeEstimates, projectBlocks } from "./mempool";
import type { Accepted } from "./mempool";
import { fundFromFaucet, payFrom } from "./payments";
import { limit } from "./rateLimits";
import { getSettings } from "./settings";
import type { Settings } from "./settings";
import { bankDepositAddress, bankKey } from "./wallets";

/**
 * Bevolut: a parody bank with play euros. It holds its customers' bitcoin
 * on its own books, and only a withdrawal puts any on the chain. There is
 * no sign-in: a random token in the browser is the whole account.
 */

const ENTRIES_SHOWN = 100;
/** Addresses an account keeps as checked, newest last. */
const MAX_VERIFIED = 50;

/** An open account and what it holds, or a refusal. */
async function requireAccount(ctx: MutationCtx, token: string) {
  const chain = await requireChain(ctx);
  if (chain.resetting) {
    reject("not-ready");
  }
  const account = await findAccount(ctx, token);
  if (!account) {
    reject("bank-account");
  }
  await limit(ctx, "bankAction", account._id);
  const deposits = await depositsTo(ctx, account.address, chain.tipHeight);
  return {
    account,
    chain,
    deposits,
    sats: bitcoinBalance(account, deposits),
  };
}

async function requirePrice(ctx: QueryCtx): Promise<number> {
  const { EUR } = await latestPrices(ctx);
  if (!EUR) {
    reject("bank-no-price");
  }
  return EUR;
}

function topUpTerms(
  account: Doc<"bankAccounts">,
  settings: Settings
): TopUpTerms {
  return {
    daily: settings.bankTopUpLimit * 100,
    since: account.topUpDay,
    used: account.topUpTotal,
  };
}

/** Addresses the account proved to be its owner's. */
function verifiedAddresses(
  account: Doc<"bankAccounts">,
  deposits: Deposit[]
): string[] {
  const passed = passedCheck(account, deposits);
  return passed && !account.verified.includes(passed)
    ? [...account.verified, passed].slice(-MAX_VERIFIED)
    : account.verified;
}

/** The account as its app shows it. Null until it is opened. */
export const account = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const chain = await getChain(ctx);
    const found = await findAccount(ctx, token);
    if (!chain || !found) {
      return null;
    }
    const settings = await getSettings(ctx);
    const deposits = await depositsTo(ctx, found.address, chain.tipHeight);
    const booked = await ctx.db
      .query("bankEntries")
      .withIndex("by_account", (q) => q.eq("account", found._id))
      .order("desc")
      .take(ENTRIES_SHOWN);

    const entries = await Promise.all(
      booked.map(async (entry) => {
        const { txid } = entry;
        const tx =
          txid &&
          (await ctx.db
            .query("txs")
            .withIndex("by_txid", (q) => q.eq("txid", txid))
            .unique());
        return {
          address: entry.address,
          cents: entry.cents,
          failed: entry.failed ?? false,
          fee: entry.fee,
          id: entry._id as string,
          kind: entry.kind,
          pending: tx ? tx.status === "mempool" : false,
          rate: entry.rate,
          sats: entry.sats,
          time: entry.time,
          txid,
        };
      })
    );
    const incoming = deposits.map((deposit) => ({
      address: found.address,
      cents: 0,
      failed: false,
      fee: 0,
      id: `${deposit.txid}:${deposit.vout}`,
      kind: "deposit" as const,
      pending: !deposit.credited,
      rate: undefined,
      sats: deposit.sats,
      time: deposit.time,
      txid: deposit.txid,
    }));

    return {
      address: found.address,
      cents: found.cents,
      check: found.check
        ? { address: found.check.address, sats: found.check.sats }
        : null,
      entries: [...entries, ...incoming]
        .toSorted((a, b) => b.time - a.time)
        .slice(0, ENTRIES_SHOWN),
      frozen: settings.bankFrozen,
      iban: ibanOf(found.tokenHash),
      pendingSats: deposits.reduce(
        (sum, deposit) => sum + (deposit.credited ? 0 : deposit.sats),
        0
      ),
      sats: bitcoinBalance(found, deposits),
      topUp: topUpTerms(found, settings),
      verified: verifiedAddresses(found, deposits),
    };
  },
});

/** Opens the account a browser's token names, for a little work. */
export const open = mutation({
  args: { nonce: v.number(), tipHash: v.string(), token: v.string() },
  handler: async (ctx, args) => {
    const chain = await requireChain(ctx);
    if (chain.resetting) {
      reject("not-ready");
    }
    if (!TOKEN_PATTERN.test(args.token)) {
      reject("bank-account");
    }
    if (await findAccount(ctx, args.token)) {
      return;
    }
    const { faucetBits } = await getSettings(ctx);
    const knownTip =
      args.tipHash === chain.tipHash || args.tipHash === chain.prevHash;
    const challenge = bankChallenge(args.tipHash, args.token);
    if (!knownTip || !meetsTarget(challenge, args.nonce, faucetBits)) {
      reject("pow");
    }
    await limit(ctx, "bankOpen");
    const tokenHash = hashToken(args.token);
    await ctx.db.insert("bankAccounts", {
      address: bankDepositAddress(tokenHash),
      cents: 0,
      sats: 0,
      tokenHash,
      topUpDay: 0,
      topUpTotal: 0,
      verified: [],
    });
  },
});

/** Adds play euros, up to the day's limit. */
export const topUp = mutation({
  args: { cents: v.number(), token: v.string() },
  handler: async (ctx, { cents, token }) => {
    const { account: found } = await requireAccount(ctx, token);
    if (!Number.isSafeInteger(cents) || cents < MIN_TOP_UP) {
      reject("bank-amount");
    }
    const terms = topUpTerms(found, await getSettings(ctx));
    const now = Date.now();
    const sameDay = now - terms.since < TOP_UP_DAY_MS;
    if (cents > topUpLeft(terms, now)) {
      reject(
        "bank-top-up-limit",
        sameDay ? terms.since + TOP_UP_DAY_MS : undefined
      );
    }
    await ctx.db.patch(found._id, {
      cents: found.cents + cents,
      topUpDay: sameDay ? found.topUpDay : now,
      topUpTotal: (sameDay ? found.topUpTotal : 0) + cents,
    });
    await ctx.db.insert("bankEntries", {
      account: found._id,
      cents,
      fee: 0,
      kind: "topUp",
      sats: 0,
      time: now,
    });
  },
});

/**
 * Buys or sells at the bank's rate. `amount` is what the customer hands
 * over (cents to buy, sats to sell), `price` the market price they saw.
 */
export const trade = mutation({
  args: {
    amount: v.number(),
    price: v.number(),
    side: v.union(v.literal("buy"), v.literal("sell")),
    token: v.string(),
  },
  handler: async (ctx, args) => {
    const { account: found, sats } = await requireAccount(ctx, args.token);
    const price = await requirePrice(ctx);
    if (!(Math.abs(price - args.price) <= price * PRICE_TOLERANCE)) {
      reject("bank-price");
    }
    const quote = quoteTrade(args.side, args.amount, price);
    if (!quote) {
      reject("bank-amount");
    }
    const buying = args.side === "buy";
    if (buying ? quote.cents > found.cents : quote.sats > sats) {
      reject("bank-funds");
    }
    const cents = buying ? -quote.cents : quote.cents;
    const change = buying ? quote.sats : -quote.sats;
    await ctx.db.patch(found._id, {
      cents: found.cents + cents,
      sats: found.sats + change,
    });
    await ctx.db.insert("bankEntries", {
      account: found._id,
      cents,
      fee: quote.fee,
      kind: args.side,
      rate: quote.rate,
      sats: change,
      time: Date.now(),
    });
    return { cents, sats: change };
  },
});

/**
 * Starts the ownership check of an address: the customer sends a small,
 * random amount from that wallet to their Bevolut address. Asking again
 * for the same address keeps the amount.
 */
export const startCheck = mutation({
  args: { address: v.string(), token: v.string() },
  handler: async (ctx, args) => {
    const { account: found, deposits } = await requireAccount(ctx, args.token);
    const address = normalizeAddress(args.address);
    if (!addressKind(address)) {
      reject("invalid-address");
    }
    const verified = verifiedAddresses(found, deposits);
    if (verified.includes(address) || found.check?.address === address) {
      return;
    }
    await ctx.db.patch(found._id, {
      check: {
        address,
        sats: 1000 + Math.floor(Math.random() * 9000),
        time: Date.now(),
      },
      // The last check's result would go with it.
      verified,
    });
  },
});

/**
 * Coins the hot wallet gets each time it runs low. Several, as each can
 * only be spent so many times before a block confirms.
 */
const REFILL_COINS = 4;

/** Pays a withdrawal from the hot wallet, refilled first if it runs low. */
async function payWithdrawal(
  ctx: MutationCtx,
  options: { feeRate: number; sats: number; tipHeight: number; to: string }
): Promise<Accepted> {
  const { feeRate, sats, tipHeight, to } = options;
  const pay = async () =>
    await payFrom(ctx, {
      amount: sats,
      feeRate,
      key: bankKey(),
      kind: "bank",
      tipHeight,
      to,
    });
  const paid = await pay();
  if (paid) {
    return paid;
  }
  const refilled = await fundFromFaucet(ctx, {
    address: bankKey().address,
    count: REFILL_COINS,
    feeRate,
    tipHeight,
    value: Math.max(SATS_PER_BTC, sats * 2),
  });
  return (refilled ? await pay() : null) ?? reject("bank-empty");
}

/**
 * Sends bitcoin to a wallet: a real transaction on the playground chain.
 * The recipient gets `sats`; the fees come on top, up to the `maxFee` the
 * customer agreed to.
 */
export const withdraw = mutation({
  args: {
    address: v.string(),
    maxFee: v.number(),
    sats: v.number(),
    token: v.string(),
  },
  handler: async (ctx, args) => {
    const {
      account: found,
      chain,
      deposits,
      sats: balance,
    } = await requireAccount(ctx, args.token);
    const settings = await getSettings(ctx);
    if (settings.bankFrozen) {
      reject("bank-frozen");
    }
    const address = normalizeAddress(args.address);
    const kind = addressKind(address);
    if (!kind) {
      reject("invalid-address");
    }
    if (
      !Number.isSafeInteger(args.sats) ||
      args.sats < Math.max(MIN_WITHDRAWAL, dustLimit(kind)) ||
      args.sats > MAX_WITHDRAWAL
    ) {
      reject("bank-amount");
    }
    const price = await requirePrice(ctx);
    const { medium } = feeEstimates(await projectBlocks(ctx, settings));
    const fees = withdrawalFees(kind, medium, price);
    if (fees.total > args.maxFee) {
      reject("bank-fee");
    }
    const total = args.sats + fees.total;
    if (total > balance) {
      reject("bank-funds");
    }
    const verified = verifiedAddresses(found, deposits);
    if (needsOwnershipCheck(args.sats, price) && !verified.includes(address)) {
      reject("bank-check");
    }

    // Before paying: making room for the transaction can push out another
    // withdrawal, which gives back to these same books.
    await ctx.db.patch(found._id, { sats: found.sats - total, verified });
    const { txid } = await payWithdrawal(ctx, {
      feeRate: medium,
      sats: args.sats,
      tipHeight: chain.tipHeight,
      to: address,
    });
    await ctx.db.insert("bankEntries", {
      account: found._id,
      address,
      cents: 0,
      fee: fees.total,
      kind: "withdrawal",
      sats: -total,
      time: Date.now(),
      txid,
    });
    return { fee: fees.total, txid };
  },
});
