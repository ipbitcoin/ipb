import { estimateVsize } from "./address";
import type { ScriptKind } from "./address";
import { SATS_PER_BTC } from "./policy";

/**
 * The terms of Bevolut, the playground's parody bank, shared by the app's
 * previews and the server that applies them. Euros are whole cents and
 * bitcoin whole sats throughout.
 */

/** Of each trade, as on the real app's free plan, and at least MIN_TRADE_FEE. */
export const TRADE_FEE = 0.0149;
/** Cents. */
export const MIN_TRADE_FEE = 149;

/** How far from the market price the bank buys and sells: its spread. */
export const SPREAD = 0.005;

/** Cents, fee included. */
export const MIN_TRADE = 200;

/** How far the price may move between a preview and its order. */
export const PRICE_TOLERANCE = 0.005;

/**
 * Trading stops on an older price, in case its sources go down: whoever
 * looks the real one up would know which way to trade.
 */
export const PRICE_MAX_AGE_MS = 30 * 60 * 1000;

/** Cents the bank keeps on each withdrawal, besides the network fee. */
export const WITHDRAWAL_SERVICE_FEE = 99;

/** Sats. */
export const MIN_WITHDRAWAL = 1000;
export const MAX_WITHDRAWAL = 5 * SATS_PER_BTC;

/**
 * Cents. Above €1,000, EU rules (Regulation 2023/1113) have a provider
 * check that a self-hosted wallet is its customer's.
 */
export const OWNERSHIP_CHECK_ABOVE = 100_000;

/** Cents. */
export const MIN_TOP_UP = 100;

export interface TopUpTerms {
  /** Cents a day. */
  daily: number;
  /** When the current day began, and the cents added since. */
  since: number;
  used: number;
}

export const TOP_UP_DAY_MS = 24 * 60 * 60 * 1000;

/** Cents of play euros that may still be added at `now`. */
export function topUpLeft(terms: TopUpTerms, now: number): number {
  const used = now - terms.since < TOP_UP_DAY_MS ? terms.used : 0;
  return Math.max(0, terms.daily - used);
}

export const TOKEN_PATTERN = /^[\da-f]{64}$/;

/** What opening an account proves work on. */
export function bankChallenge(tipHash: string, token: string): string {
  return `bank:${tipHash}:${token}`;
}

export type TradeSide = "buy" | "sell";

export interface TradeQuote {
  /** Euros out of the account when buying, into it when selling. */
  cents: number;
  /** Bitcoin into the account when buying, out of it when selling. */
  sats: number;
  /** Cents, part of what a buyer pays and taken from what a seller gets. */
  fee: number;
  /** Euros per bitcoin, spread included. */
  rate: number;
}

function tradeFee(cents: number): number {
  return Math.max(MIN_TRADE_FEE, Math.round(cents * TRADE_FEE));
}

/** Euros per bitcoin the bank sells or buys at, in whole cents. */
export function tradeRate(side: TradeSide, price: number): number {
  const spread = side === "buy" ? SPREAD : -SPREAD;
  return Math.round(price * (1 + spread) * 100) / 100;
}

/**
 * A trade at the market `price`. `amount` is what the customer hands over:
 * cents when buying, sats when selling. Null when it is too small.
 */
export function quoteTrade(
  side: TradeSide,
  amount: number,
  price: number
): TradeQuote | null {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return null;
  }
  const rate = tradeRate(side, price);
  if (side === "buy") {
    const fee = tradeFee(amount);
    const sats = Math.floor(((amount - fee) / 100 / rate) * SATS_PER_BTC);
    return amount >= MIN_TRADE && sats > 0
      ? { cents: amount, fee, rate, sats }
      : null;
  }
  const gross = Math.floor((amount / SATS_PER_BTC) * rate * 100);
  const fee = tradeFee(gross);
  return gross >= MIN_TRADE
    ? { cents: gross - fee, fee, rate, sats: amount }
    : null;
}

/** What sats are worth at the market price, in cents. */
export function worthCents(sats: number, price: number): number {
  return Math.round((sats / SATS_PER_BTC) * price * 100);
}

export interface WithdrawalFees {
  /** Sats for the miners: one input, the payment and the change. */
  network: number;
  /** Sats the bank keeps. */
  service: number;
  total: number;
}

export function withdrawalFees(
  kind: ScriptKind,
  feeRate: number,
  price: number
): WithdrawalFees {
  const network = Math.ceil(estimateVsize(1, [kind, "wpkh"]) * feeRate);
  const service = Math.ceil(
    (WITHDRAWAL_SERVICE_FEE / 100 / price) * SATS_PER_BTC
  );
  return { network, service, total: network + service };
}

/** Whether a withdrawal is large enough to need the ownership check. */
export function needsOwnershipCheck(sats: number, price: number): boolean {
  return worthCents(sats, price) > OWNERSHIP_CHECK_ABOVE;
}

/** No bank's identifier: BEVO isn't one, and 00 marks a test. */
export const BANK_BIC = "BEVOPT00";

/**
 * An account number that looks Portuguese and is refused everywhere: 00
 * never passes the IBAN checksum, and BEVO isn't a bank.
 */
export function ibanOf(tokenHash: string): string {
  const digits = [...tokenHash]
    .slice(0, 17)
    .map((digit) => String(Number.parseInt(digit, 16) % 10))
    .join("");
  return `PT00BEVO${digits}`;
}
