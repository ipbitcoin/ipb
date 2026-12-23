/// <reference types="vite/client" />
import { register } from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, vi } from "vitest";

import { api, internal } from "../convex/_generated/api";
import type { Doc } from "../convex/_generated/dataModel";
import schema from "../convex/schema";
import { DEFAULT_SETTINGS } from "../convex/settings";
import { botKeys } from "../convex/wallets";
import { faucetChallenge, meetsTarget, minerChallenge } from "../shared/pow";

const modules = import.meta.glob("../convex/**/*.*s");

/** Two valid P2WPKH addresses (BIP173's examples). */
export const ALICE = "bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4";
export const BOB = "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq";
export const SERVICE_KEY = "test service key";
/** Low enough that a test finds a nonce in a handful of tries. */
export const BITS = 4;

export function solve(challenge: string): number {
  let nonce = 0;
  while (!meetsTarget(challenge, nonce, BITS)) {
    nonce += 1;
  }
  return nonce;
}

export function newTest() {
  const t = convexTest(schema, modules);
  register(t);
  return t;
}

export type Test = ReturnType<typeof newTest>;

export async function start(): Promise<Test> {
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

export async function status(t: Test) {
  const current = await t.query(api.chain.status, {});
  if (!current) {
    throw new Error("No chain");
  }
  return current;
}

export async function claim(t: Test, address: string, deviceId: string) {
  const { tipHash } = await status(t);
  return await t.mutation(api.faucet.claim, {
    address,
    deviceId,
    nonce: solve(faucetChallenge(tipHash, address)),
    tipHash,
  });
}

export async function share(t: Test, address: string) {
  const { tipHash } = await status(t);
  return await t.mutation(api.miner.submitShare, {
    address,
    nonce: solve(minerChallenge(tipHash, address)),
    tipHash,
  });
}

/** One of the traffic bot's premined coins, spendable from block 0. */
export async function botCoin(t: Test): Promise<Doc<"outputs">> {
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

/** What every test here runs under. */
export function frozenClockAndSecrets(): void {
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
}
