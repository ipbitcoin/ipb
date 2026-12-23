/// <reference types="vite/client" />
import { register } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "../convex/_generated/api";
import type { Doc } from "../convex/_generated/dataModel";
import schema from "../convex/schema";
import { DEFAULT_SETTINGS } from "../convex/settings";
import { botKeys, faucetKey, signPayment } from "../convex/wallets";
import { MEMPOOL_EXPIRY_MS, SATS_PER_BTC } from "../shared/policy";
import { faucetChallenge, meetsTarget, minerChallenge } from "../shared/pow";

const modules = import.meta.glob("../convex/**/*.*s");

/** Two valid P2WPKH addresses (BIP173's examples). */
const ALICE = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4";
const BOB = "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq";
const SERVICE_KEY = "test service key";
/** Low enough that a test finds a nonce in a handful of tries. */
const BITS = 4;

function solve(challenge: string): number {
  let nonce = 0;
  while (!meetsTarget(challenge, nonce, BITS)) {
    nonce += 1;
  }
  return nonce;
}

function newTest() {
  const t = convexTest(schema, modules);
  register(t);
  return t;
}

type Test = ReturnType<typeof newTest>;

async function start(): Promise<Test> {
  const t = newTest();
  await t.run(async (ctx) => {
    await ctx.db.insert("settings", {
      ...DEFAULT_SETTINGS,
      faucetBits: BITS,
      shareBits: BITS,
    });
  });
  await t.mutation(internal.chain.init, {});
  return t;
}

async function status(t: Test) {
  const current = await t.query(api.chain.status, {});
  if (!current) {
    throw new Error("No chain");
  }
  return current;
}

async function chainRow(t: Test) {
  return await t.run(async (ctx) => await ctx.db.query("chain").first());
}

async function claim(t: Test, address: string, deviceId: string) {
  const { tipHash } = await status(t);
  return await t.mutation(api.faucet.claim, {
    address,
    deviceId,
    nonce: solve(faucetChallenge(tipHash, address)),
    tipHash,
  });
}

async function share(t: Test, address: string) {
  const { tipHash } = await status(t);
  return await t.mutation(api.miner.submitShare, {
    address,
    nonce: solve(minerChallenge(tipHash, address)),
    tipHash,
  });
}

/** One of the traffic bot's premined coins, spendable from block 0. */
async function botCoin(t: Test): Promise<Doc<"outputs">> {
  const [bot] = botKeys();
  const coin = await t.run(async (ctx) =>
    bot
      ? await ctx.db
          .query("outputs")
          .withIndex("by_address_spent", (q) =>
            // oxlint-disable-next-line no-useless-undefined -- an index matches a missing field by `undefined`.
            q.eq("address", bot.address).eq("spentBy", undefined)
          )
          .first()
      : null
  );
  if (!coin) {
    throw new Error("No bot coin");
  }
  return coin;
}

/** The bot paying Alice from `coin` at `feeRate` sat/vB. */
function botPayment(coin: Doc<"outputs">, feeRate: number): string {
  const [bot] = botKeys();
  const hex = bot ? signPayment(bot, coin, ALICE, 100_000, feeRate) : null;
  if (!hex) {
    throw new Error("Couldn't sign");
  }
  return hex;
}

async function rowCounts(t: Test) {
  return await t.run(async (ctx) => ({
    chain: (await ctx.db.query("chain").collect()).length,
    mempoolTotals: (await ctx.db.query("mempoolTotals").collect()).length,
    round: (await ctx.db.query("round").collect()).length,
    traffic: (await ctx.db.query("traffic").collect()).length,
  }));
}

beforeEach(() => {
  // Frozen clock: scheduled blocks never fire unless a test mines one.
  vi.useFakeTimers();
  vi.stubEnv("WALLET_SECRET", "test wallet secret");
  vi.stubEnv("SERVICE_KEY", SERVICE_KEY);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("chain rows", () => {
  test("genesis creates one tip, round, totals and traffic row", async () => {
    const t = await start();
    expect(await rowCounts(t)).toEqual({
      chain: 1,
      mempoolTotals: 1,
      round: 1,
      traffic: 1,
    });
    const current = await status(t);
    expect(current.tipHeight).toBe(0);
    expect(current.miner.roundShares).toBe(0);
    expect(current.mempool).toEqual({ count: 0, fees: 0, vsize: 0 });
  });

  test("a share writes the round, not the chain", async () => {
    const t = await start();
    const before = await chainRow(t);
    const { nextBlockAt } = await status(t);

    const result = await share(t, ALICE);

    expect(result).toMatchObject({ roundShares: 1, status: "accepted" });
    expect(await chainRow(t)).toEqual(before);
    const current = await status(t);
    expect(current.miner.roundShares).toBe(1);
    expect(current.nextBlockAt).toBeLessThanOrEqual(nextBlockAt);
  });

  test("a faucet payment writes the mempool totals, not the chain", async () => {
    const t = await start();
    const before = await chainRow(t);

    const { txid } = await claim(t, ALICE, "device-a");

    expect(await chainRow(t)).toEqual(before);
    const { mempool } = await status(t);
    expect(mempool.count).toBe(1);
    expect(mempool.vsize).toBeGreaterThan(0);
    expect(mempool.fees).toBeGreaterThan(0);
    const tx = await t.query(api.explorer.tx, { txid });
    expect(tx?.status).toBe("mempool");
    expect(tx?.nextBlockAt).toBe((await status(t)).nextBlockAt);
  });

  test("a block confirms the mempool and starts a new round", async () => {
    const t = await start();
    await share(t, ALICE);
    const { txid } = await claim(t, BOB, "device-b");

    await t.mutation(internal.mining.mine, { force: true });

    const after = await status(t);
    expect(after.tipHeight).toBe(1);
    expect(after.miner.roundShares).toBe(0);
    expect(after.mempool).toEqual({ count: 0, fees: 0, vsize: 0 });
    const tx = await t.query(api.explorer.tx, { txid });
    expect(tx?.status).toBe("confirmed");
    expect(tx?.confirmations).toBe(1);
    expect(tx?.nextBlockAt).toBeNull();
  });
});

describe("explorer.latest", () => {
  test("lists the newest payments, never coinbases", async () => {
    const t = await start();
    const first = await claim(t, ALICE, "device-a");
    vi.setSystemTime(Date.now() + 1000);
    const second = await claim(t, BOB, "device-b");
    for (let block = 0; block < 3; block += 1) {
      await t.mutation(internal.mining.mine, { force: true });
    }

    const { txs } = await t.query(api.explorer.latest, {});

    expect(txs.map((tx) => tx.txid)).toEqual([second.txid, first.txid]);
  });
});

describe("fee projection", () => {
  test("promises the next block only what fits beside the coinbase", async () => {
    const t = await start();
    // 20,000 vB of room: four of these five fit.
    await t.run(async (ctx) => {
      const settings = await ctx.db.query("settings").first();
      const premine = await ctx.db.query("txs").first();
      if (!settings || !premine) {
        throw new Error("No genesis");
      }
      await ctx.db.patch(settings._id, { maxBlockVsize: 30_000 });
      for (const feeRate of [10, 8, 6, 4, 2]) {
        await ctx.db.insert("txs", {
          fee: feeRate * 5000,
          feeRate,
          hex: "",
          inputs: [{ address: ALICE, txid: premine.txid, value: 1, vout: 0 }],
          kind: "user",
          outputs: [],
          status: "mempool",
          time: Date.now(),
          txid: feeRate.toString(16).padStart(64, "0"),
          vsize: 5000,
        });
      }
    });

    const { estimates, projected } = await t.query(api.chain.fees, {});
    expect(projected.map((block) => block.txCount)).toEqual([4, 1]);
    expect(estimates.high).toBe(5);

    await t.mutation(internal.mining.mine, { force: true });
    const block = await t.query(api.explorer.block, { id: "1" });
    expect(block?.txCount).toBe(1 + 4);
  });
});

describe("server balances", () => {
  /** What the faucet's coins add up to, coin by coin. */
  async function faucetCoins(t: Test): Promise<number> {
    const { address } = faucetKey();
    const coins = await t.run(
      async (ctx) =>
        await ctx.db
          .query("outputs")
          .withIndex("by_address_spent", (q) =>
            // oxlint-disable-next-line no-useless-undefined -- an index matches a missing field by `undefined`.
            q.eq("address", address).eq("spentBy", undefined)
          )
          .collect()
    );
    return coins.reduce((sum, coin) => sum + coin.value, 0);
  }

  async function faucetOverview(t: Test) {
    const { chain } = await t.query(api.admin.overview, {
      serviceKey: SERVICE_KEY,
    });
    if (!chain) {
      throw new Error("No chain");
    }
    return chain.faucet;
  }

  test("follow claims, blocks and evictions", async () => {
    const t = await start();
    await claim(t, ALICE, "device-a");
    await t.mutation(internal.mining.mine, { force: true });
    await claim(t, BOB, "device-b");

    const before = await faucetOverview(t);
    expect(before.immature).toBeGreaterThan(3 * SATS_PER_BTC);
    expect(before.spendable + before.immature).toBe(await faucetCoins(t));

    vi.setSystemTime(Date.now() + MEMPOOL_EXPIRY_MS + 1000);
    await t.mutation(internal.mempool.expire, {});
    const after = await faucetOverview(t);
    expect(after.spendable + after.immature).toBe(await faucetCoins(t));
    expect(after.spendable).toBeGreaterThan(before.spendable);
  });

  test("the watchdog adds them to a chain from before them", async () => {
    const t = await start();
    await t.run(async (ctx) => {
      for (const row of await ctx.db.query("balances").collect()) {
        await ctx.db.delete(row._id);
      }
    });

    await t.mutation(internal.mining.watchdog, {});

    expect((await faucetOverview(t)).spendable).toBe(await faucetCoins(t));
  });

  test("an address with too many coins shows its kept balance", async () => {
    const t = await start();
    const { address } = faucetKey();
    await t.run(async (ctx) => {
      for (let vout = 0; vout < 1000; vout += 1) {
        await ctx.db.insert("outputs", {
          address,
          txid: "f".repeat(64),
          value: 1000,
          vout,
        });
      }
    });

    const page = await t.query(api.explorer.address, { address });

    expect(page?.totals).toBeNull();
    expect(page?.balance).toBe(1000 * SATS_PER_BTC);
  });

  test("small coins sent back never block the faucet", async () => {
    const t = await start();
    const { address } = faucetKey();
    await t.run(async (ctx) => {
      // As if every premined coin but the newest had been spent already.
      const coins = await ctx.db
        .query("outputs")
        .withIndex("by_address", (q) => q.eq("address", address))
        .collect();
      for (const coin of coins.slice(0, -1)) {
        await ctx.db.patch(coin._id, { value: 1000 });
      }
    });

    const { txid } = await claim(t, ALICE, "device-a");

    expect(txid).toHaveLength(64);
  });
});

describe("mempool totals", () => {
  test("a replacement swaps the transaction it replaces", async () => {
    const t = await start();
    const coin = await botCoin(t);
    const replaced = await t.mutation(api.txs.broadcast, {
      hex: botPayment(coin, 2),
    });

    const replacement = await t.mutation(api.txs.broadcast, {
      hex: botPayment(coin, 10),
    });

    const { mempool } = await status(t);
    expect(mempool).toEqual({
      count: 1,
      fees: replacement.fee,
      vsize: replacement.vsize,
    });
    const old = await t.query(api.explorer.tx, { txid: replaced.txid });
    expect(old?.status).toBe("replaced");
  });

  test("one address can only relay so many a minute", async () => {
    const t = await start();
    const coin = await botCoin(t);
    const [bot] = botKeys();
    const relay = async (feeRate: number) =>
      await t.mutation(api.txs.broadcast, {
        hex: (bot && signPayment(bot, coin, ALICE, 100_000, feeRate)) ?? "",
      });
    // Each replaces the last at a higher fee rate.
    for (let feeRate = 2; feeRate < 42; feeRate += 1) {
      await relay(feeRate);
    }

    await expect(relay(50)).rejects.toThrow("rate-limited");

    vi.setSystemTime(Date.now() + 60_000);
    expect((await relay(50)).txid).toHaveLength(64);
  });

  test("expiry takes two-week-old transactions out", async () => {
    const t = await start();
    const { txid } = await t.mutation(api.txs.broadcast, {
      hex: botPayment(await botCoin(t), 2),
    });
    vi.setSystemTime(Date.now() + MEMPOOL_EXPIRY_MS + 1000);

    await t.mutation(internal.mempool.expire, {});

    const { mempool } = await status(t);
    expect(mempool).toEqual({ count: 0, fees: 0, vsize: 0 });
    const tx = await t.query(api.explorer.tx, { txid });
    expect(tx?.status).toBe("expired");
  });
});

describe("admin.resetChain", () => {
  test("starts a new chain with exactly one of each row", async () => {
    const t = await start();
    const { genesisHash } = await status(t);
    await claim(t, ALICE, "device-a");

    await t.action(api.admin.resetChain, { serviceKey: SERVICE_KEY });

    expect(await rowCounts(t)).toEqual({
      chain: 1,
      mempoolTotals: 1,
      round: 1,
      traffic: 1,
    });
    const after = await status(t);
    expect(after.genesisHash).not.toBe(genesisHash);
    expect(after.mempool.count).toBe(0);
  });

  test("a reset stopped halfway leaves the chain whole", async () => {
    const t = await start();
    await t.mutation(internal.admin.stopJobs, {});
    await t.mutation(internal.admin.wipe, { table: "outputs" });

    // The watchdog leaves a resetting chain alone, and the admin still
    // sees it, so the reset can be run again.
    await t.mutation(internal.mining.watchdog, {});
    const { chain } = await t.query(api.admin.overview, {
      serviceKey: SERVICE_KEY,
    });
    expect(chain?.paused).toBe(true);
    expect(await rowCounts(t)).toEqual({
      chain: 1,
      mempoolTotals: 1,
      round: 1,
      traffic: 1,
    });

    await t.action(api.admin.resetChain, { serviceKey: SERVICE_KEY });
    expect((await status(t)).paused).toBe(false);
  });
});
