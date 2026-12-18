import { scriptAddress } from "@ipb/playground-backend/shared/address";
import { base64, hex } from "@scure/base";
import type { HDKey } from "@scure/bip32";
import { NETWORK, p2wpkh, Transaction } from "@scure/btc-signer";

import { HARDENED } from "./ur";
import { nodeAt } from "./wallet";
import type { Chain, Plan } from "./wallet";

/**
 * PSBTs (BIP174) for every app: built from a plan with the wallet's key
 * origins, reviewed and signed with keys from a seed (in the app, or on a
 * hardware wallet), merged, and finalized into the transaction to
 * broadcast.
 */

export function fingerprintHex(value: number): string {
  return value.toString(16).padStart(8, "0");
}

function originPath(chain: Chain, index: number): number[] {
  return [84 + HARDENED, HARDENED, HARDENED, chain, index];
}

export function createPsbt(
  account: HDKey,
  fingerprint: string,
  plan: Plan,
  ownPath: (address: string) => { chain: Chain; index: number } | undefined
): string {
  const master = Number.parseInt(fingerprint, 16);
  const tx = new Transaction();
  for (const coin of plan.inputs) {
    const { publicKey } = nodeAt(account, coin.chain, coin.index);
    if (!publicKey) {
      throw new Error("Missing public key");
    }
    tx.addInput({
      bip32Derivation: [
        [
          publicKey,
          { fingerprint: master, path: originPath(coin.chain, coin.index) },
        ],
      ],
      index: coin.vout,
      sequence: 0xff_ff_ff_fd,
      txid: coin.txid,
      witnessUtxo: {
        amount: BigInt(coin.value),
        script: p2wpkh(publicKey, NETWORK).script,
      },
    });
  }
  for (const [index, output] of plan.outputs.entries()) {
    tx.addOutputAddress(output.address, BigInt(output.value), NETWORK);
    const path = ownPath(output.address);
    const publicKey = path
      ? nodeAt(account, path.chain, path.index).publicKey
      : null;
    if (path && publicKey) {
      tx.updateOutput(index, {
        bip32Derivation: [
          [
            publicKey,
            { fingerprint: master, path: originPath(path.chain, path.index) },
          ],
        ],
      });
    }
  }
  return base64.encode(tx.toPSBT());
}

export interface PsbtInput {
  txid: string;
  vout: number;
  value: number;
  address: string;
  sequence: number;
  /** The wallet key that signs it: chain and index under the account. */
  path: { chain: Chain; index: number } | null;
  signed: boolean;
}

export interface PsbtOutput {
  address: string;
  value: number;
  /** Ours, with the chain and index: change pays the wallet back. */
  path: { chain: Chain; index: number } | null;
}

export interface PsbtView {
  version: number;
  locktime: number;
  inputs: PsbtInput[];
  outputs: PsbtOutput[];
  fee: number;
  /** Every input signed. */
  signed: boolean;
  /** The id the transaction will have: segwit signatures don't change it. */
  txid: string;
  /** The unsigned transaction, or the final one when finalized. */
  bytes: Uint8Array;
}

/** A key's chain and index under this wallet's m/84'/0'/0', if it is one. */
function ourPath(
  derivations:
    | [Uint8Array, { fingerprint: number; path: number[] }][]
    | undefined,
  fingerprint: string
): { chain: Chain; index: number } | null {
  const master = Number.parseInt(fingerprint, 16);
  for (const [, origin] of derivations ?? []) {
    const [purpose, coin, account, chain, index] = origin.path;
    if (
      origin.fingerprint === master &&
      origin.path.length === 5 &&
      purpose === 84 + HARDENED &&
      coin === HARDENED &&
      account === HARDENED &&
      (chain === 0 || chain === 1) &&
      index !== undefined &&
      index < HARDENED
    ) {
      return { chain, index };
    }
  }
  return null;
}

/** The master fingerprints a PSBT's inputs name; none if it won't parse. */
export function psbtFingerprints(psbt: string): Set<string> {
  const found = new Set<string>();
  try {
    const tx = Transaction.fromPSBT(base64.decode(psbt));
    for (let index = 0; index < tx.inputsLength; index += 1) {
      for (const [, origin] of tx.getInput(index).bip32Derivation ?? []) {
        found.add(fingerprintHex(origin.fingerprint));
      }
    }
  } catch {
    found.clear();
  }
  return found;
}

/**
 * `incoming` merged into `current`, so signatures made elsewhere join the
 * ones here. Null when it is not a PSBT for the same transaction.
 */
export function mergePsbt(
  current: string,
  incoming: Uint8Array
): string | null {
  try {
    const known = Transaction.fromPSBT(base64.decode(current));
    const other = Transaction.fromPSBT(incoming);
    if (other.id !== known.id) {
      return null;
    }
    return base64.encode(known.combine(other).toPSBT());
  } catch {
    return null;
  }
}

export function readPsbt(psbt: string, fingerprint: string): PsbtView {
  const tx = Transaction.fromPSBT(base64.decode(psbt));
  const inputs: PsbtInput[] = [];
  for (let index = 0; index < tx.inputsLength; index += 1) {
    const input = tx.getInput(index);
    const script = input.witnessUtxo?.script;
    inputs.push({
      address: script ? (scriptAddress(script)?.address ?? "") : "",
      path: ourPath(input.bip32Derivation, fingerprint),
      sequence: input.sequence ?? 0xff_ff_ff_ff,
      signed:
        (input.partialSig?.length ?? 0) > 0 ||
        input.finalScriptWitness !== undefined,
      txid: input.txid ? hex.encode(input.txid) : "",
      value: Number(input.witnessUtxo?.amount ?? 0n),
      vout: input.index ?? 0,
    });
  }
  const outputs: PsbtOutput[] = [];
  for (let index = 0; index < tx.outputsLength; index += 1) {
    const output = tx.getOutput(index);
    outputs.push({
      address: output.script
        ? (scriptAddress(output.script)?.address ?? "")
        : "",
      path: ourPath(output.bip32Derivation, fingerprint),
      value: Number(output.amount ?? 0n),
    });
  }
  return {
    bytes: tx.toBytes(true, false),
    fee: Number(tx.fee),
    inputs,
    locktime: tx.lockTime,
    outputs,
    signed: inputs.length > 0 && inputs.every((input) => input.signed),
    txid: tx.id,
    version: tx.version,
  };
}

/** The final transaction from a fully signed PSBT. */
export function finalizePsbt(psbt: string): {
  hex: string;
  txid: string;
  vsize: number;
  bytes: Uint8Array;
} {
  const tx = Transaction.fromPSBT(base64.decode(psbt));
  tx.finalize();
  return { bytes: tx.extract(), hex: tx.hex, txid: tx.id, vsize: tx.vsize };
}

// Review on a signing device: what a hardware wallet checks and shows
// before it signs, from its own keys rather than what the PSBT claims.

export interface ReviewedOutput {
  address: string;
  value: number;
  /** The device's own key, checked by deriving it: change or a receive address. */
  path: { chain: Chain; index: number } | null;
}

export interface PsbtReview {
  outputs: ReviewedOutput[];
  /** From every input's amount: only a floor when some aren't the device's. */
  fee: number;
  /** Some inputs are someone else's: their amounts can't be checked. */
  foreignInputs: boolean;
}

export type PsbtProblem = "invalid" | "nothing-to-sign" | "missing-amount";

/** The key a PSBT entry claims for the master `fingerprint`. */
function claimedKey(
  derivations:
    | [Uint8Array, { fingerprint: number; path: number[] }][]
    | undefined,
  fingerprint: string
): Uint8Array | undefined {
  const master = Number.parseInt(fingerprint, 16);
  return derivations?.find(([, origin]) => origin.fingerprint === master)?.[0];
}

/** Checks that `path` under `account` is the key and script claimed. */
function derivedMatches(
  account: HDKey,
  path: { chain: Chain; index: number },
  claimed: Uint8Array | undefined,
  script: Uint8Array | undefined
): boolean {
  const { publicKey } = nodeAt(account, path.chain, path.index);
  if (!publicKey || !script) {
    return false;
  }
  const expected = p2wpkh(publicKey, NETWORK).script;
  return (
    (claimed === undefined || hex.encode(claimed) === hex.encode(publicKey)) &&
    hex.encode(script) === hex.encode(expected)
  );
}

/** An input's chain and index when `account` holds its key, by deriving it. */
function ownInput(
  tx: Transaction,
  index: number,
  account: HDKey,
  fingerprint: string
): { chain: Chain; index: number } | null {
  const input = tx.getInput(index);
  const path = ourPath(input.bip32Derivation, fingerprint);
  return path &&
    derivedMatches(
      account,
      path,
      claimedKey(input.bip32Derivation, fingerprint),
      input.witnessUtxo?.script
    )
    ? path
    : null;
}

/**
 * What a device holding `account` (under master `fingerprint`) would show
 * for a PSBT: each output, with the device's own ones marked only when it
 * derives the same key, and the fee from the amounts the inputs spend.
 */
export function reviewPsbt(
  psbt: Uint8Array,
  account: HDKey,
  fingerprint: string
): PsbtReview | PsbtProblem {
  let tx: Transaction;
  try {
    tx = Transaction.fromPSBT(psbt);
  } catch {
    return "invalid";
  }
  let ownInputs = 0;
  let totalIn = 0n;
  for (let index = 0; index < tx.inputsLength; index += 1) {
    const input = tx.getInput(index);
    if (input.witnessUtxo === undefined) {
      return "missing-amount";
    }
    totalIn += input.witnessUtxo.amount;
    if (ownInput(tx, index, account, fingerprint)) {
      ownInputs += 1;
    }
  }
  if (ownInputs === 0) {
    return "nothing-to-sign";
  }
  const outputs: ReviewedOutput[] = [];
  let totalOut = 0n;
  for (let index = 0; index < tx.outputsLength; index += 1) {
    const output = tx.getOutput(index);
    const amount = output.amount ?? 0n;
    totalOut += amount;
    const path = ourPath(output.bip32Derivation, fingerprint);
    const claimed = claimedKey(output.bip32Derivation, fingerprint);
    outputs.push({
      address: output.script
        ? (scriptAddress(output.script)?.address ?? "")
        : "",
      path:
        path && derivedMatches(account, path, claimed, output.script)
          ? path
          : null,
      value: Number(amount),
    });
  }
  if (totalOut > totalIn) {
    return "invalid";
  }
  return {
    fee: Number(totalIn - totalOut),
    foreignInputs: ownInputs < tx.inputsLength,
    outputs,
  };
}

/**
 * Signs every input the account holds the key for, checked by deriving
 * it, as the review counts them. Throws when there is none to sign.
 */
export function signPsbt(
  psbt: string,
  account: HDKey,
  fingerprint: string
): string {
  const tx = Transaction.fromPSBT(base64.decode(psbt));
  let signed = 0;
  for (let index = 0; index < tx.inputsLength; index += 1) {
    const path = ownInput(tx, index, account, fingerprint);
    const key = path
      ? nodeAt(account, path.chain, path.index).privateKey
      : null;
    if (key) {
      tx.signIdx(key, index);
      signed += 1;
    }
  }
  if (signed === 0) {
    throw new Error("No input to sign");
  }
  return base64.encode(tx.toPSBT());
}
