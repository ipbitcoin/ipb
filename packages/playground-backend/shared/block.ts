import { hex } from "@scure/base";
import { RawTx, Script, ScriptNum } from "@scure/btc-signer";
import { sha256x2 } from "@scure/btc-signer/utils.js";

import { outputScript } from "./address";

/** Display order (big-endian hex) ↔ internal order (little-endian bytes). */
function internalBytes(value: string): Uint8Array {
  return hex.decode(value).toReversed();
}

function displayHex(internal: Uint8Array): string {
  return hex.encode(internal.toReversed());
}

/** The txid of raw transaction bytes, as explorers show it. */
export function txidOf(raw: Uint8Array): string {
  return displayHex(sha256x2(raw));
}

export interface CoinbaseOutput {
  address: string;
  value: number;
}

/**
 * A coinbase transaction: one input spending nothing, its script carrying
 * the height (BIP34), a tag and `extraNonce`, and the reward split across
 * `outputs`. The extra nonce (the previous block's hash, or random bytes
 * for genesis) keeps txids unique across chains, so nothing from an old
 * chain can be replayed on a new one.
 */
export function buildCoinbase(
  height: number,
  outputs: CoinbaseOutput[],
  extraNonce: Uint8Array
): { hex: string; txid: string; vsize: number } {
  const raw = RawTx.encode({
    inputs: [
      {
        finalScriptSig: Script.encode([
          ScriptNum().encode(BigInt(height)),
          new TextEncoder().encode("/IPB Playground/"),
          extraNonce,
        ]),
        index: 0xff_ff_ff_ff,
        sequence: 0xff_ff_ff_ff,
        txid: new Uint8Array(32),
      },
    ],
    lockTime: 0,
    outputs: outputs.map((output) => ({
      amount: BigInt(output.value),
      script: outputScript(output.address),
    })),
    segwitFlag: false,
    version: 2,
    witnesses: undefined,
  });
  // No witness data: weight is 4 × size, so vsize is the byte length.
  return { hex: hex.encode(raw), txid: txidOf(raw), vsize: raw.length };
}

export function merkleRoot(txids: string[]): string {
  let level = txids.map(internalBytes);
  if (level.length === 0) {
    return "0".repeat(64);
  }
  while (level.length > 1) {
    const next: Uint8Array[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] ?? left;
      if (left && right) {
        next.push(sha256x2(left, right));
      }
    }
    level = next;
  }
  return displayHex(level[0] ?? new Uint8Array(32));
}

function uint32le(value: number): Uint8Array {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value % 2 ** 32, true);
  return bytes;
}

/**
 * The block hash: sha256d of a real 80-byte header. There is no
 * proof-of-work behind it, so the nonce is just random.
 */
export function blockHash(header: {
  prevHash: string;
  merkleRoot: string;
  time: number;
  nonce: number;
}): string {
  const bytes = new Uint8Array(80);
  bytes.set(uint32le(0x20_00_00_00), 0);
  bytes.set(internalBytes(header.prevHash), 4);
  bytes.set(internalBytes(header.merkleRoot), 36);
  bytes.set(uint32le(Math.floor(header.time / 1000)), 68);
  bytes.set(uint32le(0x1d_00_ff_ff), 72);
  bytes.set(uint32le(header.nonce), 76);
  return displayHex(sha256x2(bytes));
}
