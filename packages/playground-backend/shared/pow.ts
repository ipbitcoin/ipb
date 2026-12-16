import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

/**
 * Browser proof-of-work. A share is a nonce for which
 * sha256(sha256(challenge) ‖ nonce as 8 bytes LE) starts with at least
 * `bits` zero bits. 40 bytes fit one SHA-256 block, so each attempt costs a
 * single compression. The challenge commits to the chain tip, so work goes
 * stale with each block.
 */

export function minerChallenge(tipHash: string, address: string): string {
  return `share:${tipHash}:${address}`;
}

export function faucetChallenge(tipHash: string, address: string): string {
  return `faucet:${tipHash}:${address}`;
}

/** A hasher for one challenge that reuses its buffer across nonces. */
export function createPowHasher(
  challenge: string
): (nonce: number) => Uint8Array {
  const buffer = new Uint8Array(40);
  buffer.set(sha256(utf8ToBytes(challenge)));
  const view = new DataView(buffer.buffer);
  return (nonce) => {
    view.setUint32(32, nonce % 2 ** 32, true);
    view.setUint32(36, Math.floor(nonce / 2 ** 32), true);
    return sha256(buffer);
  };
}

export function powHashHex(challenge: string, nonce: number): string {
  return bytesToHex(createPowHasher(challenge)(nonce));
}

export function leadingZeroBits(hash: Uint8Array): number {
  let bits = 0;
  for (const byte of hash) {
    if (byte === 0) {
      bits += 8;
      continue;
    }
    return bits + Math.clz32(byte) - 24;
  }
  return bits;
}

export function meetsTarget(
  challenge: string,
  nonce: number,
  bits: number
): boolean {
  return (
    Number.isSafeInteger(nonce) &&
    nonce >= 0 &&
    leadingZeroBits(createPowHasher(challenge)(nonce)) >= bits
  );
}
