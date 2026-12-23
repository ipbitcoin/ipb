/**
 * The range each numeric setting may take. admin.updateSettings enforces
 * them, and the admin form uses them for its inputs.
 */
export const SETTING_LIMITS = {
  bankTopUpLimit: { max: 1_000_000, min: 0 },
  faucetAddressCooldownSec: { max: 604_800, min: 0 },
  faucetAmount: { max: 100_000_000, min: 1000 },
  faucetBits: { max: 26, min: 0 },
  faucetCutPct: { max: 100, min: 0 },
  faucetDeviceCooldownSec: { max: 604_800, min: 0 },
  faucetHourlyCap: { max: 10_000, min: 1 },
  maxBlockTxs: { max: 1000, min: 2 },
  // Room for the coinbase plus the largest transaction.
  maxBlockVsize: { max: 4_000_000, min: 30_000 },
  maxSharesPerRound: { max: 1000, min: 1 },
  meanIntervalSec: { max: 3600, min: 10 },
  minIntervalSec: { max: 3600, min: 5 },
  shareBits: { max: 30, min: 8 },
  shareBonusSec: { max: 60, min: 0 },
  trafficMaxFeeRate: { max: 1000, min: 1 },
  trafficMempoolCap: { max: 20_000, min: 0 },
  trafficMinFeeRate: { max: 1000, min: 1 },
  trafficTxPerMin: { max: 120, min: 1 },
} as const;

export type NumericSetting = keyof typeof SETTING_LIMITS;

export function isNumericSetting(key: string): key is NumericSetting {
  return Object.hasOwn(SETTING_LIMITS, key);
}
