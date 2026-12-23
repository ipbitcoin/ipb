import { v } from "convex/values";
import type { Infer } from "convex/values";

import type { QueryCtx } from "./_generated/server";

/** What admins tune from apps/admin. Times in seconds, amounts in sats. */
export const settingsFields = {
  /** Mean of the random gap between blocks. */
  meanIntervalSec: v.number(),
  /** No block comes sooner than this after the last, however many shares. */
  minIntervalSec: v.number(),
  /** How much each accepted share pulls the next block in. */
  shareBonusSec: v.number(),
  /** Leading zero bits a share needs. */
  shareBits: v.number(),
  /** Shares one address may submit per block. */
  maxSharesPerRound: v.number(),
  maxBlockVsize: v.number(),
  /** Keeps a block inside Convex's per-mutation write limits. */
  maxBlockTxs: v.number(),
  faucetEnabled: v.boolean(),
  faucetAmount: v.number(),
  faucetAddressCooldownSec: v.number(),
  faucetDeviceCooldownSec: v.number(),
  faucetBits: v.number(),
  /** Claims the faucet pays per hour, whoever asks. */
  faucetHourlyCap: v.number(),
  /** Percent of each block reward kept by the faucet when miners share it. */
  faucetCutPct: v.number(),
  /** Bevolut refuses withdrawals, as an exchange in trouble would. */
  bankFrozen: v.boolean(),
  /** Play euros a Bevolut account may add a day. */
  bankTopUpLimit: v.number(),
  trafficEnabled: v.boolean(),
  trafficTxPerMin: v.number(),
  trafficMinFeeRate: v.number(),
  trafficMaxFeeRate: v.number(),
  /** Bot transactions stop while the mempool holds this many. */
  trafficMempoolCap: v.number(),
};

export const settingsObject = v.object(settingsFields);

export type Settings = Infer<typeof settingsObject>;

export const DEFAULT_SETTINGS: Settings = {
  bankFrozen: false,
  bankTopUpLimit: 10_000,
  faucetAddressCooldownSec: 60 * 60,
  faucetAmount: 100_000,
  faucetBits: 18,
  faucetCutPct: 20,
  faucetDeviceCooldownSec: 10 * 60,
  faucetHourlyCap: 300,
  faucetEnabled: true,
  maxBlockTxs: 1000,
  maxBlockVsize: 1_000_000,
  maxSharesPerRound: 60,
  meanIntervalSec: 120,
  minIntervalSec: 20,
  shareBits: 20,
  shareBonusSec: 3,
  trafficEnabled: false,
  trafficMaxFeeRate: 40,
  trafficMempoolCap: 3000,
  trafficMinFeeRate: 1,
  trafficTxPerMin: 30,
};

/** Every setting optional, for partial updates. */
export const settingsPatch = settingsObject.partial();

export async function getSettings(ctx: QueryCtx): Promise<Settings> {
  const row = await ctx.db.query("settings").first();
  if (!row) {
    return DEFAULT_SETTINGS;
  }
  const { _id, _creationTime, ...settings } = row;
  return { ...DEFAULT_SETTINGS, ...settings };
}
