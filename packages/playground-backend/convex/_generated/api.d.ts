/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as balances from "../balances.js";
import type * as bank from "../bank.js";
import type * as bankLedger from "../bankLedger.js";
import type * as chain from "../chain.js";
import type * as crons from "../crons.js";
import type * as explorer from "../explorer.js";
import type * as faucet from "../faucet.js";
import type * as lib from "../lib.js";
import type * as mempool from "../mempool.js";
import type * as miner from "../miner.js";
import type * as mining from "../mining.js";
import type * as payments from "../payments.js";
import type * as price from "../price.js";
import type * as rateLimits from "../rateLimits.js";
import type * as settings from "../settings.js";
import type * as traffic from "../traffic.js";
import type * as txs from "../txs.js";
import type * as wallet from "../wallet.js";
import type * as wallets from "../wallets.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  balances: typeof balances;
  bank: typeof bank;
  bankLedger: typeof bankLedger;
  chain: typeof chain;
  crons: typeof crons;
  explorer: typeof explorer;
  faucet: typeof faucet;
  lib: typeof lib;
  mempool: typeof mempool;
  miner: typeof miner;
  mining: typeof mining;
  payments: typeof payments;
  price: typeof price;
  rateLimits: typeof rateLimits;
  settings: typeof settings;
  traffic: typeof traffic;
  txs: typeof txs;
  wallet: typeof wallet;
  wallets: typeof wallets;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
