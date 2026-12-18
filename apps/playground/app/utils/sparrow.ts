import {
  addressKind,
  dustLimit,
  estimateVsize,
  keyHash,
  scriptAddress,
} from "@ipb/playground-backend/shared/address";
import type { ScriptKind } from "@ipb/playground-backend/shared/address";
import {
  INCREMENTAL_RELAY_FEE_RATE,
  MIN_RELAY_FEE_RATE,
} from "@ipb/playground-backend/shared/policy";
import { base64, hex } from "@scure/base";
import type { HDKey } from "@scure/bip32";
import { NETWORK, p2wpkh, Transaction } from "@scure/btc-signer";

import type {
  SparrowKeystore,
  SparrowUnit,
  SparrowUnitFormat,
} from "~/composables/usePlaygroundStore";

import {
  ACCOUNT_PATH,
  accountFor,
  accountFromXpub,
  masterFor,
  nodeAt,
  xpubOf,
} from "./wallet";
import type { Chain, Coin, Output, Plan, PlanError } from "./wallet";

/**
 * Sparrow's internals on top of the playground wallet: keystores and the
 * wallet password, descriptors, its multi-payment coin selection and the
 * PSBT flow (create, sign, finalize), all in the browser.
 */

export const DERIVATION = "m/84'/0'/0'";

const HARDENED = 0x80_00_00_00;

export function fingerprintHex(value: number): string {
  return value.toString(16).padStart(8, "0");
}

/** A keystore from BIP39 words, as Sparrow's "Mnemonic Words (BIP39)". */
export function seedKeystore(
  mnemonic: string,
  passphrase: string
): Omit<SparrowKeystore, "seed" | "sealed"> {
  const master = masterFor(mnemonic, passphrase);
  return {
    derivation: DERIVATION,
    fingerprint: fingerprintHex(master.fingerprint),
    label: "BIP39",
    xpub: master.derive(ACCOUNT_PATH).publicExtendedKey,
  };
}

/** The account's public key, enough to watch the wallet. */
export function watchAccount(keystore: SparrowKeystore): HDKey | null {
  return accountFromXpub(keystore.xpub);
}

/** The account with its private keys, from seed words. */
export function signingAccount(seed: {
  mnemonic: string;
  passphrase: string;
}): HDKey {
  return accountFor(seed.mnemonic, seed.passphrase);
}

// The wallet password: seed words are encrypted with a key stretched from
// it, so a wallet with a password keeps no words in plain text.

const PASSWORD_ROUNDS = 210_000;

async function passwordKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return await crypto.subtle.deriveKey(
    { hash: "SHA-256", iterations: PASSWORD_ROUNDS, name: "PBKDF2", salt },
    base,
    { length: 256, name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );
}

function bytesOf(text: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array(base64.decode(text));
}

export async function sealSeed(
  seed: { mnemonic: string; passphrase: string },
  password: string
): Promise<NonNullable<SparrowKeystore["sealed"]>> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await passwordKey(password, salt);
  const data = await crypto.subtle.encrypt(
    { iv, name: "AES-GCM" },
    key,
    new TextEncoder().encode(JSON.stringify(seed))
  );
  return {
    data: base64.encode(new Uint8Array(data)),
    iv: base64.encode(iv),
    salt: base64.encode(salt),
  };
}

/** The seed words, or null when the password is wrong. */
export async function openSeed(
  sealed: NonNullable<SparrowKeystore["sealed"]>,
  password: string
): Promise<{ mnemonic: string; passphrase: string } | null> {
  try {
    const key = await passwordKey(password, bytesOf(sealed.salt));
    const plain = await crypto.subtle.decrypt(
      { iv: bytesOf(sealed.iv), name: "AES-GCM" },
      key,
      bytesOf(sealed.data)
    );
    const parsed: unknown = JSON.parse(new TextDecoder().decode(plain));
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    const mnemonic: unknown = Reflect.get(parsed, "mnemonic");
    const passphrase: unknown = Reflect.get(parsed, "passphrase");
    return typeof mnemonic === "string" && typeof passphrase === "string"
      ? { mnemonic, passphrase }
      : null;
  } catch {
    return null;
  }
}

// Descriptors (BIP380), with their checksum.

const INPUT_CHARSET =
  "0123456789()[],'/*abcdefgh@:$%{}IJKLMNOPQRSTUVWXYZ&+-.;<=>?!^_|~ijklmnopqrstuvwxyzABCDEFGH`#\"\\ ";
const CHECKSUM_CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const GENERATOR = [
  0xf5_de_e5_19_89n,
  0xa9_fd_ca_33_12n,
  0x1b_ab_10_e3_2dn,
  0x37_06_b1_67_7an,
  0x64_4d_62_6f_fdn,
];

/* oxlint-disable no-bitwise -- BIP380 defines the checksum on bits. */
function polymod(symbols: number[]): bigint {
  let check = 1n;
  for (const value of symbols) {
    const top = check >> 35n;
    check = ((check & 0x7_ff_ff_ff_ffn) << 5n) ^ BigInt(value);
    for (const [index, generator] of GENERATOR.entries()) {
      if ((top >> BigInt(index)) & 1n) {
        check ^= generator;
      }
    }
  }
  return check;
}

export function withChecksum(descriptor: string): string {
  const symbols: number[] = [];
  let groups: number[] = [];
  for (const char of descriptor) {
    const value = INPUT_CHARSET.indexOf(char);
    if (value === -1) {
      return descriptor;
    }
    symbols.push(value & 31);
    groups.push(value >> 5);
    if (groups.length === 3) {
      symbols.push(
        (groups[0] ?? 0) * 9 + (groups[1] ?? 0) * 3 + (groups[2] ?? 0)
      );
      groups = [];
    }
  }
  if (groups.length === 1) {
    symbols.push(groups[0] ?? 0);
  } else if (groups.length === 2) {
    symbols.push((groups[0] ?? 0) * 3 + (groups[1] ?? 0));
  }
  const check = polymod([...symbols, 0, 0, 0, 0, 0, 0, 0, 0]) ^ 1n;
  let sum = "";
  for (let index = 0; index < 8; index += 1) {
    sum += CHECKSUM_CHARSET[Number((check >> BigInt(5 * (7 - index))) & 31n)];
  }
  return `${descriptor}#${sum}`;
}
/* oxlint-enable no-bitwise */

/** The wallet's full output descriptor, as Sparrow exports it. */
export function walletDescriptor(keystore: SparrowKeystore): string {
  const account = watchAccount(keystore);
  const key = account ? xpubOf(account) : keystore.xpub;
  const origin = `${keystore.fingerprint}${keystore.derivation.slice(1)}`;
  return withChecksum(`wpkh([${origin}]${key}/<0;1>/*)`);
}

/** One address's descriptor, as on Sparrow's Receive tab. */
export function addressDescriptor(
  keystore: SparrowKeystore,
  account: HDKey,
  chain: Chain,
  index: number
): string {
  const { publicKey } = nodeAt(account, chain, index);
  const origin = `${keystore.fingerprint}${keystore.derivation.slice(1)}/${chain}/${index}`;
  return `wpkh([${origin}]${publicKey ? hex.encode(publicKey) : ""})`;
}

/** "OP_0 <20-byte key hash>", the script a P2WPKH address pays. */
export function scriptOf(address: string): string[] {
  const hash = keyHash(address);
  return hash ? ["OP_0", hex.encode(hash)] : [];
}

/** Labels with `key` set to `text`, or without it when `text` is blank. */
export function withLabel(
  labels: Record<string, string>,
  key: string,
  text: string
): Record<string, string> {
  const rest = Object.fromEntries(
    Object.entries(labels).filter(([entry]) => entry !== key)
  );
  const value = text.trim();
  return value ? { ...rest, [key]: value } : rest;
}

// Amounts, as Sparrow prints them.

/** Below 1 BTC, "Auto" shows sats. */
const AUTO_THRESHOLD = 100_000_000;

export function resolveUnit(
  unit: SparrowUnit,
  reference: number
): "btc" | "sats" {
  if (unit !== "auto") {
    return unit;
  }
  return Math.abs(reference) >= AUTO_THRESHOLD ? "btc" : "sats";
}

const SEPARATORS: Record<
  SparrowUnitFormat,
  { group: string; decimal: string }
> = {
  comma: { decimal: ",", group: "." },
  dot: { decimal: ".", group: "," },
  space: { decimal: ",", group: " " },
};

function group(digits: string, separator: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/** 100000 → "0.00100000" in BTC, "100,000" in sats. */
export function formatAmount(
  sats: number,
  unit: "btc" | "sats",
  format: SparrowUnitFormat
): string {
  const { decimal, group: separator } = SEPARATORS[format];
  const sign = sats < 0 ? "-" : "";
  const value = Math.abs(sats);
  if (unit === "sats") {
    return `${sign}${group(String(value), separator)}`;
  }
  const whole = Math.floor(value / 100_000_000);
  const fraction = String(value % 100_000_000).padStart(8, "0");
  return `${sign}${group(String(whole), separator)}${decimal}${fraction}`;
}

/**
 * Reads an amount typed in `unit`, or null. Group separators are only
 * taken between groups of three digits before the decimal mark, so "0,5"
 * in the dot format is refused rather than read as 5.
 */
export function parseAmount(
  input: string,
  unit: "btc" | "sats",
  format: SparrowUnitFormat
): number | null {
  const { decimal, group: separator } = SEPARATORS[format];
  const [whole = "", fraction, extra] = input.trim().split(decimal);
  if (extra !== undefined) {
    return null;
  }
  const groups = whole.split(separator);
  const grouped =
    groups.length === 1 ||
    groups.every((part, index) =>
      index === 0 ? /^\d{1,3}$/.test(part) : /^\d{3}$/.test(part)
    );
  const digits = groups.join("");
  if (
    !grouped ||
    !/^\d*$/.test(digits) ||
    !/^\d*$/.test(fraction ?? "") ||
    (digits === "" && !fraction)
  ) {
    return null;
  }
  if (unit === "sats") {
    return fraction === undefined ? Number(digits) : null;
  }
  if ((fraction ?? "").length > 8) {
    return null;
  }
  return (
    Number(digits || "0") * 100_000_000 +
    Number((fraction ?? "").padEnd(8, "0"))
  );
}

/** A BIP21 "amount=": BTC with a dot and at most 8 decimals, or null. */
export function parseUriAmount(input: string): number | null {
  return /^\d+(\.\d{1,8})?$/.test(input)
    ? parseAmount(input, "btc", "dot")
    : null;
}

// Fees: the rate to confirm within a number of blocks, read from the
// projected blocks the way the playground node estimates them.

export const TARGET_BLOCKS = [1, 2, 3, 4, 5, 6, 8, 10, 25, 50];

export function targetFeeRate(
  projected: { feeMin: number; vsize: number }[],
  maxBlockVsize: number,
  target: number
): number {
  const block = projected[target - 1];
  if (!block) {
    return 1;
  }
  const full = target < projected.length || block.vsize >= maxBlockVsize * 0.95;
  return full ? Math.max(1, Math.ceil(block.feeMin + 0.01)) : 1;
}

// Coin selection for one or more payments, one of which may take the rest.

export interface Payment {
  address: string;
  amount: number | "max";
}

const CHANGE_KIND: ScriptKind = "wpkh";

/**
 * Picks coins for `payments` at `feeRate`. `required` coins are always
 * spent (coins picked in UTXOs, or a replaced transaction's inputs); more
 * come from `coins`, confirmed first, then largest. Change below dust goes
 * to the fee. `fee` fixes the fee instead of the rate, never below the
 * relay minimum. `replaced` is what a replaced transaction paid: a
 * replacement must pay more in total and per vbyte, as the node requires.
 */
export function planSpend(options: {
  coins: Coin[];
  required?: Coin[];
  payments: Payment[];
  feeRate: number;
  fee?: number | null;
  changeAddress: string;
  replaced?: { fee: number; feeRate: number } | null;
}): Plan | PlanError {
  const { feeRate, payments, replaced } = options;
  const kinds: ScriptKind[] = [];
  for (const payment of payments) {
    const kind = addressKind(payment.address);
    if (!kind) {
      return "invalid-address";
    }
    kinds.push(kind);
    if (payment.amount !== "max" && payment.amount < dustLimit(kind)) {
      return "dust";
    }
  }
  if (payments.length === 0) {
    return "invalid-address";
  }
  // vsize is an upper bound, so a fee that clears these on it clears
  // them on the signed transaction too.
  const feeFor = (vsize: number) =>
    Math.max(
      options.fee ?? Math.ceil(vsize * feeRate),
      Math.ceil(vsize * MIN_RELAY_FEE_RATE),
      replaced
        ? Math.max(
            replaced.fee + Math.ceil(vsize * INCREMENTAL_RELAY_FEE_RATE) + 1,
            Math.floor(replaced.feeRate * vsize) + 1
          )
        : 0
    );
  const fixed = payments.reduce(
    (sum, payment) => sum + (payment.amount === "max" ? 0 : payment.amount),
    0
  );
  const required = options.required ?? [];
  const taken = new Set(required.map((coin) => `${coin.txid}:${coin.vout}`));
  const extras = options.coins
    .filter((coin) => !taken.has(`${coin.txid}:${coin.vout}`))
    .toSorted(
      (a, b) =>
        Number(b.confirmations > 0) - Number(a.confirmations > 0) ||
        b.value - a.value
    );

  const maxIndex = payments.findIndex((payment) => payment.amount === "max");
  if (maxIndex !== -1) {
    // With coins picked, "Max" spends just those, as in coin control.
    const inputs = required.length > 0 ? required : extras;
    const total = inputs.reduce((sum, coin) => sum + coin.value, 0);
    const vsize = estimateVsize(inputs.length, kinds);
    const fee = feeFor(vsize);
    const rest = total - fixed - fee;
    if (inputs.length === 0 || rest < dustLimit(kinds[maxIndex] ?? "wpkh")) {
      return "insufficient";
    }
    return {
      fee,
      inputs,
      outputs: payments.map((payment) => ({
        address: payment.address,
        value: payment.amount === "max" ? rest : payment.amount,
      })),
      vsize,
    };
  }

  const outputs: Output[] = payments.map((payment) => ({
    address: payment.address,
    value: payment.amount === "max" ? 0 : payment.amount,
  }));
  for (let added = 0; added <= extras.length; added += 1) {
    const inputs = [...required, ...extras.slice(0, added)];
    if (inputs.length === 0) {
      continue;
    }
    const total = inputs.reduce((sum, coin) => sum + coin.value, 0);
    const withChange = estimateVsize(inputs.length, [...kinds, CHANGE_KIND]);
    const change = total - fixed - feeFor(withChange);
    if (change >= dustLimit(CHANGE_KIND)) {
      return {
        fee: total - fixed - change,
        inputs,
        outputs: [
          ...outputs,
          { address: options.changeAddress, value: change },
        ],
        vsize: withChange,
      };
    }
    const alone = estimateVsize(inputs.length, kinds);
    if (total - fixed >= feeFor(alone)) {
      return { fee: total - fixed, inputs, outputs, vsize: alone };
    }
  }
  return "insufficient";
}

// PSBTs (BIP174): built from a plan with the wallet's key origins, signed
// with keys from the seed, finalized into the transaction to broadcast.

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
      index !== undefined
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

/** Signs every input the account holds the key for. */
export function signPsbt(
  psbt: string,
  account: HDKey,
  fingerprint: string
): string {
  const tx = Transaction.fromPSBT(base64.decode(psbt));
  for (let index = 0; index < tx.inputsLength; index += 1) {
    const path = ourPath(tx.getInput(index).bip32Derivation, fingerprint);
    const key = path
      ? nodeAt(account, path.chain, path.index).privateKey
      : null;
    if (key) {
      tx.signIdx(key, index);
    }
  }
  return base64.encode(tx.toPSBT());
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

// The raw transaction's fields, for the hex view's colours.

export interface HexSegment {
  text: string;
  kind:
    | "version"
    | "marker"
    | "flag"
    | "count"
    | "input"
    | "output-value"
    | "output-script"
    | "witness"
    | "signature"
    | "locktime";
}

/** Splits a serialized transaction into its fields. */
export function hexSegments(bytes: Uint8Array): HexSegment[] {
  const segments: HexSegment[] = [];
  let at = 0;
  const take = (size: number, kind: HexSegment["kind"]) => {
    if (at + size > bytes.length) {
      throw new Error("Truncated transaction");
    }
    segments.push({ kind, text: hex.encode(bytes.slice(at, at + size)) });
    at += size;
  };
  // Counts and lengths: one byte, or 0xfd and two more. Playground
  // transactions never need the larger forms.
  const varint = (kind: HexSegment["kind"]): number => {
    const first = bytes[at] ?? 0;
    if (first >= 0xfe) {
      throw new Error("Unexpected length");
    }
    const wide = first === 0xfd;
    const value = wide
      ? (bytes[at + 1] ?? 0) + (bytes[at + 2] ?? 0) * 256
      : first;
    take(wide ? 3 : 1, kind);
    return value;
  };
  try {
    take(4, "version");
    const segwit = bytes[at] === 0 && bytes[at + 1] === 1;
    if (segwit) {
      take(1, "marker");
      take(1, "flag");
    }
    const inputs = varint("count");
    for (let input = 0; input < inputs; input += 1) {
      take(36, "input");
      take(varint("input"), "input");
      take(4, "input");
    }
    const outputs = varint("count");
    for (let output = 0; output < outputs; output += 1) {
      take(8, "output-value");
      take(varint("output-script"), "output-script");
    }
    if (segwit) {
      for (let input = 0; input < inputs; input += 1) {
        const items = varint("count");
        for (let item = 0; item < items; item += 1) {
          const size = varint("witness");
          take(size, size > 64 ? "signature" : "witness");
        }
      }
    }
    take(4, "locktime");
  } catch {
    return [{ kind: "input", text: hex.encode(bytes) }];
  }
  return segments.filter((segment) => segment.text.length > 0);
}
