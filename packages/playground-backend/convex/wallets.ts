import { sha512 } from "@noble/hashes/sha2.js";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { HDKey } from "@scure/bip32";
import { NETWORK, p2wpkh, Transaction } from "@scure/btc-signer";

import { addressKind, dustLimit, estimateVsize } from "../shared/address";
import type { ScriptKind } from "../shared/address";
import type { Doc } from "./_generated/dataModel";
import { env } from "./lib";

/**
 * The faucet, the traffic bot and Bevolut are ordinary wallets whose keys
 * derive from WALLET_SECRET, so their transactions pass the same checks as
 * anyone else's.
 */
export interface ServerKey {
  address: string;
  privateKey: Uint8Array;
  script: Uint8Array;
}

export const BOT_ADDRESSES = 8;

function root(): HDKey {
  const secret = env("WALLET_SECRET");
  if (!secret) {
    throw new Error("Set the WALLET_SECRET env var on this deployment");
  }
  return HDKey.fromMasterSeed(sha512(utf8ToBytes(secret)));
}

function keyAt(path: string): ServerKey {
  const { privateKey, publicKey } = root().derive(path);
  if (!privateKey || !publicKey) {
    throw new Error(`No key at ${path}`);
  }
  const { address, script } = p2wpkh(publicKey, NETWORK);
  if (!address) {
    throw new Error(`No address at ${path}`);
  }
  return { address, privateKey, script };
}

export function faucetKey(): ServerKey {
  return keyAt("m/84'/0'/0'/0/0");
}

export function botKeys(): ServerKey[] {
  return Array.from({ length: BOT_ADDRESSES }, (_, i) =>
    keyAt(`m/84'/0'/1'/0/${i}`)
  );
}

/** Bevolut's hot wallet, which pays withdrawals. */
export function bankKey(): ServerKey {
  return keyAt("m/84'/0'/2'/0/0");
}

/**
 * Where a Bevolut account receives bitcoin: an address of the bank's own,
 * from 62 bits of the account's hash so no two accounts share one.
 */
export function bankDepositAddress(tokenHash: string): string {
  const index = (from: number) =>
    Number.parseInt(tokenHash.slice(from, from + 8), 16) % 2 ** 31;
  return keyAt(`m/84'/0'/3'/${index(0)}/${index(8)}`).address;
}

/** How many addresses `serverAddresses` lists. */
export const SERVER_ADDRESSES = BOT_ADDRESSES + 2;

/** The server's working wallets, whose balances are kept as they move. */
export function serverAddresses(): string[] {
  return [faucetKey(), bankKey(), ...botKeys()].map((key) => key.address);
}

type SpentCoin = Pick<Doc<"outputs">, "txid" | "vout" | "value">;

function signInputs(
  key: ServerKey,
  coins: SpentCoin[],
  outputs: { address: string; value: number }[]
): string {
  const tx = new Transaction();
  for (const coin of coins) {
    tx.addInput({
      index: coin.vout,
      sequence: 0xff_ff_ff_fd,
      txid: coin.txid,
      witnessUtxo: { amount: BigInt(coin.value), script: key.script },
    });
  }
  for (const output of outputs) {
    tx.addOutputAddress(output.address, BigInt(output.value), NETWORK);
  }
  for (let index = 0; index < coins.length; index += 1) {
    tx.signIdx(key.privateKey, index);
  }
  tx.finalize();
  return tx.hex;
}

/**
 * Signs a transaction spending all of `coins` to `outputs`, change back
 * to the key. Change below dust goes to the fee. Returns null when the
 * coins can't cover the outputs and the fee.
 */
export function signTransfer(
  key: ServerKey,
  coins: SpentCoin[],
  outputs: { address: string; value: number }[],
  feeRate: number
): string | null {
  const kinds: ScriptKind[] = [];
  for (const output of outputs) {
    const kind = addressKind(output.address);
    if (!kind) {
      return null;
    }
    kinds.push(kind);
  }
  const spent = outputs.reduce((sum, output) => sum + output.value, 0);
  const left = coins.reduce((sum, coin) => sum + coin.value, -spent);
  const feeFor = (sizes: ScriptKind[]) =>
    Math.ceil(estimateVsize(coins.length, sizes) * feeRate);
  if (coins.length === 0 || left < feeFor(kinds)) {
    return null;
  }
  const change = left - feeFor([...kinds, "wpkh"]);
  return signInputs(
    key,
    coins,
    change >= dustLimit("wpkh")
      ? [...outputs, { address: key.address, value: change }]
      : outputs
  );
}

/** Signs a payment from one server key's UTXO, as `signTransfer` does. */
export function signPayment(
  key: ServerKey,
  coin: SpentCoin,
  to: string,
  amount: number,
  feeRate: number
): string | null {
  return signTransfer(key, [coin], [{ address: to, value: amount }], feeRate);
}

/**
 * Signs a transaction merging several of one key's coins into one output
 * at `to`. Returns null when the coins can't cover the fee above dust.
 */
export function signSweep(
  key: ServerKey,
  coins: SpentCoin[],
  to: string,
  feeRate: number
): string | null {
  const kind: ScriptKind | null = addressKind(to);
  if (!kind || coins.length === 0) {
    return null;
  }
  const total = coins.reduce((sum, coin) => sum + coin.value, 0);
  const value =
    total - Math.ceil(estimateVsize(coins.length, [kind]) * feeRate);
  if (value < dustLimit(kind)) {
    return null;
  }
  return signInputs(key, coins, [{ address: to, value }]);
}
