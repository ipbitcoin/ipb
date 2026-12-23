import { describe, expect, test, vi } from "vitest";

import { api, internal } from "../convex/_generated/api";
import { bankKey, botKeys, signTransfer } from "../convex/wallets";
import { addressKind } from "../shared/address";
import {
  bankChallenge,
  ibanOf,
  MIN_TRADE,
  MIN_TRADE_FEE,
  PRICE_MAX_AGE_MS,
  quoteTrade,
  TOP_UP_DAY_MS,
  withdrawalFees,
} from "../shared/bank";
import {
  COINBASE_MATURITY,
  MEMPOOL_EXPIRY_MS,
  SATS_PER_BTC,
} from "../shared/policy";
import {
  ALICE,
  BOB,
  botCoin,
  claim,
  frozenClockAndSecrets,
  SERVICE_KEY,
  share,
  solve,
  start,
  status,
} from "./setup";
import type { Test } from "./setup";

frozenClockAndSecrets();

const TOKEN = "ab".repeat(32);
const PRICE = 80_000;

async function setPrice(t: Test, value: number): Promise<void> {
  await t.mutation(internal.price.store, { EUR: value, USD: value });
}

async function open(t: Test, token = TOKEN): Promise<void> {
  const { tipHash } = await status(t);
  await t.mutation(api.bank.open, {
    nonce: solve(bankChallenge(tipHash, token)),
    tipHash,
    token,
  });
}

async function account(t: Test, token = TOKEN) {
  const found = await t.query(api.bank.account, { token });
  if (!found) {
    throw new Error("No account");
  }
  return found;
}

async function buy(t: Test, cents: number) {
  return await t.mutation(api.bank.trade, {
    amount: cents,
    price: PRICE,
    side: "buy",
    token: TOKEN,
  });
}

async function mine(t: Test): Promise<void> {
  await t.mutation(internal.mining.mine, { force: true });
}

/** A chain with a price and an account holding €5,000 and some bitcoin. */
async function startBank(): Promise<Test> {
  const t = await start();
  await setPrice(t, PRICE);
  await open(t);
  await t.mutation(api.bank.topUp, { cents: 900_000, token: TOKEN });
  await buy(t, 400_000);
  return t;
}

async function withdraw(t: Test, sats: number, address = ALICE) {
  return await t.mutation(api.bank.withdraw, {
    address,
    maxFee: 100_000,
    sats,
    token: TOKEN,
  });
}

/** Pays `values` to an address in one transaction from someone's wallet. */
async function send(t: Test, address: string, ...values: number[]) {
  const [wallet] = botKeys();
  const outputs = values.map((value) => ({ address, value }));
  const hex = wallet && signTransfer(wallet, [await botCoin(t)], outputs, 2);
  return await t.mutation(api.txs.broadcast, { hex: hex ?? "" });
}

/** What the hot wallet's coins add up to. */
async function hotCoins(t: Test): Promise<number> {
  const { address } = bankKey();
  const coins = await t.run(
    async (ctx) =>
      await ctx.db
        .query("outputs")
        .withIndex("by_address", (q) => q.eq("address", address))
        .collect()
  );
  return coins
    .filter((coin) => !coin.spentBy)
    .reduce((sum, coin) => sum + coin.value, 0);
}

describe("trade quotes", () => {
  test("take the fee out of what the customer pays or gets", () => {
    const bought = quoteTrade("buy", 100_000, PRICE);
    expect(bought).toMatchObject({ cents: 100_000, fee: 1490, rate: 80_400 });
    expect(bought?.sats).toBe(Math.floor((985.1 / 80_400) * SATS_PER_BTC));

    const sold = quoteTrade("sell", 1_000_000, PRICE);
    expect(sold).toMatchObject({ fee: 1186, rate: 79_600, sats: 1_000_000 });
    expect(sold?.cents).toBe(79_600 - 1186);
  });

  test("never make money by going around", () => {
    for (const cents of [MIN_TRADE, 1234, 99_999, 10_000_000]) {
      const bought = quoteTrade("buy", cents, PRICE);
      const sold = bought && quoteTrade("sell", bought.sats, PRICE);
      expect(sold?.cents ?? 0).toBeLessThan(cents);
    }
  });

  test("refuse what is too small, or no amount at all", () => {
    expect(quoteTrade("buy", MIN_TRADE - 1, PRICE)).toBeNull();
    expect(quoteTrade("buy", MIN_TRADE, PRICE)?.fee).toBe(MIN_TRADE_FEE);
    expect(quoteTrade("sell", 100, PRICE)).toBeNull();
    for (const amount of [0, -5000, 5000.5, Number.NaN, Infinity]) {
      expect(quoteTrade("buy", amount, PRICE)).toBeNull();
      expect(quoteTrade("sell", amount, PRICE)).toBeNull();
    }
  });
});

describe("accounts", () => {
  test("open once per token, for some work", async () => {
    const t = await start();
    const { tipHash } = await status(t);
    await expect(
      t.mutation(api.bank.open, { nonce: -1, tipHash, token: TOKEN })
    ).rejects.toThrow("pow");
    await expect(open(t, "not a token")).rejects.toThrow("bank-account");
    expect(await t.query(api.bank.account, { token: TOKEN })).toBeNull();

    await open(t);
    await open(t);
    await open(t, "cd".repeat(32));

    const first = await account(t);
    expect(first).toMatchObject({ cents: 0, entries: [], sats: 0 });
    expect(addressKind(first.address)).toBe("wpkh");
    const other = await account(t, "cd".repeat(32));
    expect(other.address).not.toBe(first.address);
    const rows = await t.run(
      async (ctx) => await ctx.db.query("bankAccounts").collect()
    );
    expect(rows).toHaveLength(2);
    // The token itself is never stored.
    expect(JSON.stringify(rows)).not.toContain(TOKEN);
  });

  test("have an account number no bank would take", () => {
    const iban = ibanOf("0123456789abcdef".repeat(4));
    expect(iban).toMatch(/^PT00BEVO\d{17}$/);
  });

  test("add play euros up to the day's limit", async () => {
    const t = await start();
    await open(t);
    const topUp = async (cents: number) =>
      await t.mutation(api.bank.topUp, { cents, token: TOKEN });
    await topUp(600_000);
    await topUp(400_000);
    await expect(topUp(100)).rejects.toThrow("bank-top-up-limit");
    await expect(topUp(-100)).rejects.toThrow("bank-amount");
    await expect(topUp(100.5)).rejects.toThrow("bank-amount");
    expect((await account(t)).cents).toBe(1_000_000);

    vi.setSystemTime(Date.now() + TOP_UP_DAY_MS);
    await topUp(100);
    const { cents, topUp: terms } = await account(t);
    expect(cents).toBe(1_000_100);
    expect(terms.used).toBe(100);
  });
});

describe("trades", () => {
  test("move euros and bitcoin at the bank's rate", async () => {
    const t = await startBank();
    const before = await account(t);
    const quote = quoteTrade("buy", 400_000, PRICE);
    expect(before.cents).toBe(500_000);
    expect(before.sats).toBe(quote?.sats);

    const { cents, sats } = await t.mutation(api.bank.trade, {
      amount: before.sats,
      price: PRICE,
      side: "sell",
      token: TOKEN,
    });

    const after = await account(t);
    expect(sats).toBe(-before.sats);
    expect(after.sats).toBe(0);
    expect(after.cents).toBe(500_000 + cents);
    expect(after.entries.map((entry) => entry.kind).toSorted()).toEqual([
      "buy",
      "sell",
      "topUp",
    ]);
  });

  test("need the money, a price, and the price that was shown", async () => {
    const t = await start();
    await open(t);
    await expect(buy(t, 1000)).rejects.toThrow("bank-no-price");
    await setPrice(t, PRICE);
    await expect(buy(t, 1000)).rejects.toThrow("bank-funds");
    await t.mutation(api.bank.topUp, { cents: 1000, token: TOKEN });
    await setPrice(t, PRICE * 1.01);
    await expect(buy(t, 1000)).rejects.toThrow("bank-price");
    await setPrice(t, PRICE * 1.004);
    await buy(t, 1000);
    expect((await account(t)).cents).toBe(0);

    vi.setSystemTime(Date.now() + PRICE_MAX_AGE_MS + 1);
    await expect(buy(t, 1000)).rejects.toThrow("bank-no-price");
  });
});

describe("withdrawals", () => {
  test("pay on the chain and take the fees from the books", async () => {
    const t = await startBank();
    const { sats: before } = await account(t);

    const { fee, txid } = await withdraw(t, 500_000);

    const { estimates } = await t.query(api.chain.fees, {});
    expect(fee).toBe(withdrawalFees("wpkh", estimates.medium, PRICE).total);
    const { entries, sats } = await account(t);
    expect(sats).toBe(before - 500_000 - fee);
    expect(entries.find((entry) => entry.txid === txid)).toMatchObject({
      address: ALICE,
      failed: false,
      fee,
      pending: true,
      sats: -500_000 - fee,
    });
    const tx = await t.query(api.explorer.tx, { txid });
    expect(tx?.kind).toBe("bank");
    const paid = tx?.outputs.find((output) => output.address === ALICE);
    expect(paid?.value).toBe(500_000);

    await mine(t);
    const after = await account(t);
    expect(after.sats).toBe(sats);
    expect(after.entries.find((entry) => entry.txid === txid)?.pending).toBe(
      false
    );
    // The kept balance follows the coins.
    const tracked = await t.run(
      async (ctx) =>
        await ctx.db
          .query("balances")
          .withIndex("by_address", (q) => q.eq("address", bankKey().address))
          .unique()
    );
    expect(tracked?.value).toBe(await hotCoins(t));
  });

  test("come back once when the transaction expires", async () => {
    const t = await startBank();
    const { sats: before } = await account(t);
    const { txid } = await withdraw(t, 500_000);
    const sent = await t.query(api.explorer.tx, { txid });

    vi.setSystemTime(Date.now() + MEMPOOL_EXPIRY_MS + 1000);
    await t.mutation(internal.mempool.expire, {});

    const { entries, sats } = await account(t);
    expect(sats).toBe(before);
    expect(entries.find((entry) => entry.txid === txid)?.failed).toBe(true);

    // Its parent is back once the bank pays again; its hex is still public.
    await mine(t);
    await expect(
      t.mutation(api.txs.broadcast, { hex: sent?.hex ?? "" })
    ).rejects.toThrow("already-known");
    await withdraw(t, 500_000);
    expect((await account(t)).sats).toBeLessThan(before - 500_000);
  });

  test("are refused when frozen, too small, too dear or too much", async () => {
    const t = await startBank();
    const { sats } = await account(t);
    await expect(withdraw(t, 999)).rejects.toThrow("bank-amount");
    await expect(withdraw(t, 5000, "bc1nope")).rejects.toThrow(
      "invalid-address"
    );
    await expect(withdraw(t, sats)).rejects.toThrow("bank-funds");
    await expect(
      t.mutation(api.bank.withdraw, {
        address: ALICE,
        maxFee: 1,
        sats: 5000,
        token: TOKEN,
      })
    ).rejects.toThrow("bank-fee");

    await t.mutation(api.admin.updateSettings, {
      // The tests' own share difficulty is below what an admin may set.
      patch: { bankFrozen: true, shareBits: 8 },
      serviceKey: SERVICE_KEY,
    });
    await expect(withdraw(t, 5000)).rejects.toThrow("bank-frozen");
    expect((await account(t)).frozen).toBe(true);
    expect((await account(t)).sats).toBe(sats);
  });

  test("above €1,000 only go to an address that sent a check", async () => {
    const t = await startBank();
    const large = SATS_PER_BTC / 40;
    await expect(withdraw(t, large)).rejects.toThrow("bank-check");

    await t.mutation(api.bank.startCheck, { address: ALICE, token: TOKEN });
    const { address, check } = await account(t);
    await t.mutation(api.bank.startCheck, { address: ALICE, token: TOKEN });
    expect((await account(t)).check).toEqual(check);
    const asked = check?.sats ?? 0;
    // Neither another amount nor the bank's own payment proves anything.
    await send(t, address, asked + 1);
    await withdraw(t, asked, address);
    await expect(withdraw(t, large)).rejects.toThrow("bank-check");

    await send(t, address, asked);

    expect((await account(t)).verified).toEqual([ALICE]);
    await expect(withdraw(t, large, BOB)).rejects.toThrow("bank-check");
    // A new check keeps the result of the last one.
    await t.mutation(api.bank.startCheck, { address: BOB, token: TOKEN });
    expect((await account(t)).verified).toEqual([ALICE]);
    expect((await withdraw(t, large)).txid).toHaveLength(64);
  });
});

describe("deposits", () => {
  test("count once confirmed", async () => {
    const t = await startBank();
    const { address, sats: before } = await account(t);
    const { txid } = await claim(t, address, "device-a");
    const pending = await account(t);
    expect(pending.sats).toBe(before);
    expect(pending.pendingSats).toBeGreaterThan(0);

    await mine(t);

    const after = await account(t);
    expect(after.pendingSats).toBe(0);
    expect(after.sats).toBe(before + pending.pendingSats);
    expect(after.entries.find((entry) => entry.txid === txid)).toMatchObject({
      kind: "deposit",
      pending: false,
      sats: pending.pendingSats,
    });
  });

  test("are one row a transaction, however many outputs", async () => {
    const t = await startBank();
    const { address, sats: before } = await account(t);
    await send(t, address, ...Array.from({ length: 600 }, () => 300));
    await mine(t);
    const { entries, sats } = await account(t);
    expect(sats).toBe(before + 600 * 300);
    expect(entries.filter((entry) => entry.kind === "deposit")).toHaveLength(1);
  });

  test("go when their transaction does", async () => {
    const t = await startBank();
    const { address, sats: before } = await account(t);
    await send(t, address, 50_000);
    expect((await account(t)).pendingSats).toBe(50_000);

    vi.setSystemTime(Date.now() + MEMPOOL_EXPIRY_MS + 1000);
    await t.mutation(internal.mempool.expire, {});
    await mine(t);

    const { entries, pendingSats, sats } = await account(t);
    expect({ pendingSats, sats }).toEqual({ pendingSats: 0, sats: before });
    expect(entries.some((entry) => entry.kind === "deposit")).toBe(false);
  });

  test("of mined coins count once they mature", async () => {
    const t = await startBank();
    const { address, sats: before } = await account(t);
    await share(t, address);
    await mine(t);
    const { pendingSats } = await account(t);
    expect(pendingSats).toBeGreaterThan(SATS_PER_BTC);

    for (let block = 2; block < COINBASE_MATURITY; block += 1) {
      await mine(t);
    }
    expect((await account(t)).sats).toBe(before);
    await mine(t);
    expect(await account(t)).toMatchObject({
      pendingSats: 0,
      sats: before + pendingSats,
    });
  });
});

test("a chain reset closes every account", async () => {
  const t = await startBank();
  await t.action(api.admin.resetChain, { serviceKey: SERVICE_KEY });
  expect(await t.query(api.bank.account, { token: TOKEN })).toBeNull();
  await open(t);
  expect(await account(t)).toMatchObject({ cents: 0, entries: [], sats: 0 });
});
