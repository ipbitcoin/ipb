import { sha512 } from "@noble/hashes/sha2.js";
import { utf8ToBytes } from "@noble/hashes/utils.js";
import { HDKey } from "@scure/bip32";
import { NETWORK, p2wpkh, Transaction } from "@scure/btc-signer";

import { addressKind, dustLimit, estimateVsize } from "../shared/address";
import type { ScriptKind } from "../shared/address";
import type { Doc } from "./_generated/dataModel";
import { env } from "./lib";

/**
 * The faucet and the traffic bot are ordinary wallets whose keys derive
 * from WALLET_SECRET, so their transactions pass the same checks as anyone
 * else's.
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

/** Every address the server holds coins at. */
export function serverAddresses(): string[] {
  return [faucetKey(), ...botKeys()].map((key) => key.address);
}

/**
 * Signs a payment from one server key's UTXO. Change below dust goes to
 * the fee. Returns null when the coin can't cover amount and fee.
 */
export function signPayment(
  key: ServerKey,
  coin: Pick<Doc<"outputs">, "txid" | "vout" | "value">,
  to: string,
  amount: number,
  feeRate: number
): string | null {
  const kind: ScriptKind | null = addressKind(to);
  if (!kind) {
    return null;
  }
  const withChange = Math.ceil(estimateVsize(1, [kind, "wpkh"]) * feeRate);
  const withoutChange = Math.ceil(estimateVsize(1, [kind]) * feeRate);
  const change = coin.value - amount - withChange;
  if (change < 0 && coin.value - amount < withoutChange) {
    return null;
  }
  const tx = new Transaction();
  tx.addInput({
    index: coin.vout,
    sequence: 0xff_ff_ff_fd,
    txid: coin.txid,
    witnessUtxo: { amount: BigInt(coin.value), script: key.script },
  });
  tx.addOutputAddress(to, BigInt(amount), NETWORK);
  if (change >= dustLimit("wpkh")) {
    tx.addOutputAddress(key.address, BigInt(change), NETWORK);
  }
  tx.signIdx(key.privateKey, 0);
  tx.finalize();
  return tx.hex;
}

/**
 * Signs a transaction merging several of one key's coins into one output
 * at `to`. Returns null when the coins can't cover the fee above dust.
 */
export function signSweep(
  key: ServerKey,
  coins: Pick<Doc<"outputs">, "txid" | "vout" | "value">[],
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
  const tx = new Transaction();
  for (const coin of coins) {
    tx.addInput({
      index: coin.vout,
      sequence: 0xff_ff_ff_fd,
      txid: coin.txid,
      witnessUtxo: { amount: BigInt(coin.value), script: key.script },
    });
  }
  tx.addOutputAddress(to, BigInt(value), NETWORK);
  for (let index = 0; index < coins.length; index += 1) {
    tx.signIdx(key.privateKey, index);
  }
  tx.finalize();
  return tx.hex;
}
