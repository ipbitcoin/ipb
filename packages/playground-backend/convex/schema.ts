import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

import { settingsPatch } from "./settings";

export const txKind = v.union(
  v.literal("user"),
  v.literal("faucet"),
  v.literal("bot"),
  v.literal("coinbase")
);

export const txStatus = v.union(
  v.literal("mempool"),
  v.literal("confirmed"),
  v.literal("replaced"),
  v.literal("expired")
);

export default defineSchema({
  /**
   * One row: the chain tip. It changes once per block, so the wallets and
   * explorer pages reading it rerun once per block. What changes on every
   * share or transaction lives in `round` and `mempoolTotals` instead.
   */
  chain: defineTable({
    genesisHash: v.string(),
    tipHeight: v.number(),
    tipHash: v.string(),
    /** The tip's parent: faucet work done against it still counts. */
    prevHash: v.string(),
    tipTime: v.number(),
    paused: v.boolean(),
    /** Set while an admin reset wipes the chain: public writes are refused. */
    resetting: v.optional(v.boolean()),
    // Legacy: these moved to `round`, `mempoolTotals` and `traffic`. The
    // watchdog moves them out of a chain row made before the move.
    nextBlockAt: v.optional(v.number()),
    roundShares: v.optional(v.number()),
    mempoolCount: v.optional(v.number()),
    mempoolVsize: v.optional(v.number()),
    mempoolFees: v.optional(v.number()),
    minerJob: v.optional(v.id("_scheduled_functions")),
    trafficJob: v.optional(v.id("_scheduled_functions")),
  }),

  /** One row: the mining round on the current tip. Every share writes it. */
  round: defineTable({
    nextBlockAt: v.number(),
    /** Shares submitted against the current tip. */
    shares: v.number(),
    minerJob: v.optional(v.id("_scheduled_functions")),
  }),

  /** One row: what the mempool holds. Every transaction in or out writes it. */
  mempoolTotals: defineTable({
    count: v.number(),
    vsize: v.number(),
    fees: v.number(),
  }),

  /** One row: the traffic bot's next tick, while it runs. */
  traffic: defineTable({
    job: v.optional(v.id("_scheduled_functions")),
  }),

  /** One row: everything an admin can tune. */
  // Every field optional: settings added later read their default until set.
  settings: defineTable(settingsPatch),

  blocks: defineTable({
    height: v.number(),
    hash: v.string(),
    prevHash: v.string(),
    time: v.number(),
    /** Coinbase included. */
    txCount: v.number(),
    vsize: v.number(),
    fees: v.number(),
    subsidy: v.number(),
    /** Fee rates of the block's transactions, coinbase excluded. */
    feeMin: v.number(),
    feeMedian: v.number(),
    feeMax: v.number(),
    /** Addresses the coinbase paid besides the faucet. */
    miners: v.number(),
  })
    .index("by_height", ["height"])
    .index("by_hash", ["hash"]),

  txs: defineTable({
    txid: v.string(),
    hex: v.string(),
    kind: txKind,
    status: txStatus,
    vsize: v.number(),
    fee: v.number(),
    feeRate: v.number(),
    /** First seen, ms. */
    time: v.number(),
    height: v.optional(v.number()),
    /** Position in its block; the coinbase is 0. */
    blockIndex: v.optional(v.number()),
    replacedBy: v.optional(v.string()),
    inputs: v.array(
      v.object({
        address: v.string(),
        txid: v.string(),
        value: v.number(),
        vout: v.number(),
      })
    ),
    outputs: v.array(v.object({ address: v.string(), value: v.number() })),
  })
    .index("by_txid", ["txid"])
    .index("by_status_feeRate", ["status", "feeRate"])
    .index("by_status_time", ["status", "time"])
    .index("by_height_index", ["height", "blockIndex"])
    .index("by_replacedBy", ["replacedBy"])
    .index("by_kind_time", ["kind", "time"]),

  /**
   * Every output of every mempool or confirmed transaction. Unspent ones
   * have no `spentBy`, so `by_address_spent` finds an address's UTXOs.
   */
  outputs: defineTable({
    txid: v.string(),
    vout: v.number(),
    address: v.string(),
    value: v.number(),
    /** Set on coinbase outputs, which mature 100 blocks later. */
    coinbaseHeight: v.optional(v.number()),
    /** The mempool or confirmed transaction spending it. */
    spentBy: v.optional(v.string()),
  })
    .index("by_outpoint", ["txid", "vout"])
    .index("by_address_spent", ["address", "spentBy"]),

  shares: defineTable({
    tipHash: v.string(),
    address: v.string(),
    hash: v.string(),
  })
    .index("by_tip_address", ["tipHash", "address"])
    .index("by_hash", ["hash"]),

  faucetClaims: defineTable({
    address: v.string(),
    deviceId: v.string(),
    time: v.number(),
  })
    .index("by_address", ["address", "time"])
    .index("by_device", ["deviceId", "time"])
    .index("by_time", ["time"]),

  prices: defineTable({
    currency: v.union(v.literal("EUR"), v.literal("USD")),
    value: v.number(),
    fetchedAt: v.number(),
  }).index("by_currency", ["currency"]),
});
