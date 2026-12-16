import { secp256k1 } from "@noble/curves/secp256k1.js";
import { OutScript, SigHash } from "@scure/btc-signer";
import type { Transaction } from "@scure/btc-signer";
import { hash160 } from "@scure/btc-signer/utils.js";

import { keyHash } from "./address";

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

/**
 * Checks input `index` of a parsed transaction spends the P2WPKH output at
 * `address` worth `amount` sats: the witness holds the address's public key
 * and a valid SIGHASH_ALL signature over the BIP143 digest.
 */
export function verifyP2wpkhInput(
  tx: Transaction,
  index: number,
  address: string,
  amount: number
): boolean {
  const hash = keyHash(address);
  const witness = tx.getInput(index).finalScriptWitness;
  if (!hash || !witness || witness.length !== 2) {
    return false;
  }
  const [signature, publicKey] = witness;
  if (!signature || !publicKey || publicKey.length !== 33) {
    return false;
  }
  if (!sameBytes(hash160(publicKey), hash)) {
    return false;
  }
  if (signature.at(-1) !== SigHash.ALL) {
    return false;
  }
  // BIP143: a P2WPKH input signs the P2PKH script of its key hash.
  const scriptCode = OutScript.encode({ hash, type: "pkh" });
  const digest = tx.preimageWitnessV0(
    index,
    scriptCode,
    SigHash.ALL,
    BigInt(amount)
  );
  try {
    return secp256k1.verify(signature.slice(0, -1), digest, publicKey, {
      format: "der",
      lowS: true,
      prehash: false,
    });
  } catch {
    return false;
  }
}
