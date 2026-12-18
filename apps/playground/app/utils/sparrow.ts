import { keyHash } from "@ipb/playground-backend/shared/address";
import { hex } from "@scure/base";
import type { HDKey } from "@scure/bip32";

import type {
  SparrowKeystore,
  SparrowUnit,
  SparrowUnitFormat,
} from "~/composables/usePlaygroundStore";

import { fingerprintHex } from "./psbt";
import {
  ACCOUNT_PATH,
  accountFor,
  accountFromXpub,
  masterFor,
  nodeAt,
  xpubOf,
} from "./wallet";
import type { Chain } from "./wallet";

/**
 * Sparrow's internals on top of the playground wallet: keystores,
 * descriptors and amounts as Sparrow prints them. Coin selection, PSBTs
 * and the seed's encryption are shared with the other apps.
 */

export const DERIVATION = "m/84'/0'/0'";

/** A keystore from BIP39 words, as Sparrow's "Mnemonic Words (BIP39)". */
export function seedKeystore(
  mnemonic: string,
  passphrase: string
): Omit<SparrowKeystore, "seed" | "sealed"> {
  const master = masterFor(mnemonic, passphrase);
  return {
    derivation: DERIVATION,
    device: null,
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
