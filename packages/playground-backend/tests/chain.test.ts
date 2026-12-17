/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "../convex/_generated/api";
import schema from "../convex/schema";
import { DEFAULT_SETTINGS } from "../convex/settings";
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
  return convexTest(schema, modules);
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

describe("legacy chain rows", () => {
  test("the watchdog moves the round, totals and job out of the chain", async () => {
    const t = newTest();
    const nextBlockAt = Date.now() + 60_000;
    await t.run(async (ctx) => {
      await ctx.db.insert("settings", DEFAULT_SETTINGS);
      await ctx.db.insert("chain", {
        genesisHash: "11".repeat(32),
        mempoolCount: 2,
        mempoolFees: 400,
        mempoolVsize: 300,
        nextBlockAt,
        paused: false,
        prevHash: "00".repeat(32),
        roundShares: 5,
        tipHash: "11".repeat(32),
        tipHeight: 0,
        tipTime: Date.now(),
      });
    });

    await t.mutation(internal.mining.watchdog, {});

    expect(await rowCounts(t)).toEqual({
      chain: 1,
      mempoolTotals: 1,
      round: 1,
      traffic: 1,
    });
    const current = await status(t);
    expect(current.nextBlockAt).toBe(nextBlockAt);
    expect(current.miner.roundShares).toBe(5);
    expect(current.mempool).toEqual({ count: 2, fees: 400, vsize: 300 });
    const row = await chainRow(t);
    expect(row?.mempoolCount).toBeUndefined();
    expect(row?.nextBlockAt).toBeUndefined();
    expect(row?.roundShares).toBeUndefined();
    // The miner job moved to the round.
    const round = await t.run(
      async (ctx) => await ctx.db.query("round").first()
    );
    expect(round?.minerJob).toBeDefined();
  });

  test("the watchdog doesn't bring back rows a reset just wiped", async () => {
    const t = await start();
    await t.mutation(internal.admin.stopJobs, {});
    await t.run(async (ctx) => {
      const round = await ctx.db.query("round").first();
      if (round) {
        await ctx.db.delete(round._id);
      }
    });

    await t.mutation(internal.mining.watchdog, {});

    expect((await rowCounts(t)).round).toBe(0);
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
});
