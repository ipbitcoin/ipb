/**
 * Consensus and relay rules for the playground chain. Most values follow
 * Bitcoin Core's defaults; the ones that differ say why.
 */

export const SATS_PER_BTC = 100_000_000;

/** Blocks before a coinbase output can be spent, as on mainnet. */
export const COINBASE_MATURITY = 100;

export const HALVING_INTERVAL = 210_000;

/** 3.125 BTC: the playground starts in the current mainnet subsidy era. */
export const INITIAL_SUBSIDY = 312_500_000;

/** sat/vB */
export const MIN_RELAY_FEE_RATE = 1;

/** sat/vB a replacement must add on top of what it replaces (BIP125 rule 4). */
export const INCREMENTAL_RELAY_FEE_RATE = 1;

/**
 * Smaller than Core's 100,000 vB so a transaction document, raw hex
 * included, stays well under Convex's 1 MiB document limit.
 */
export const MAX_TX_VSIZE = 20_000;

/** Unconfirmed ancestors a transaction may have, counting itself. */
export const MAX_ANCESTORS = 25;

/** Transactions one replacement may evict (BIP125 rule 5). */
export const MAX_REPLACEMENTS = 100;

export const MEMPOOL_EXPIRY_MS = 14 * 24 * 60 * 60 * 1000;

/** Unused addresses a wallet looks ahead on each chain (BIP44). */
export const GAP_LIMIT = 20;

export function blockSubsidy(height: number): number {
  const halvings = Math.floor(height / HALVING_INTERVAL);
  return halvings >= 64 ? 0 : Math.floor(INITIAL_SUBSIDY / 2 ** halvings);
}
