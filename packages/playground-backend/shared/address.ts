import { Address, NETWORK, OutScript } from "@scure/btc-signer";

/** Output types the playground relays: every standard mainnet address. */
export type ScriptKind = "pkh" | "sh" | "wpkh" | "wsh" | "tr";

const KINDS = new Set<string>(["pkh", "sh", "wpkh", "wsh", "tr"]);

function isScriptKind(type: string): type is ScriptKind {
  return KINDS.has(type);
}

/** Bitcoin Core's dust thresholds at its default 3 sat/vB dust relay fee. */
const DUST_LIMIT: Record<ScriptKind, number> = {
  pkh: 546,
  sh: 540,
  tr: 330,
  wpkh: 294,
  wsh: 330,
};

/** Serialized output size in vbytes. */
const OUTPUT_VSIZE: Record<ScriptKind, number> = {
  pkh: 34,
  sh: 32,
  tr: 43,
  wpkh: 31,
  wsh: 43,
};

const address = Address(NETWORK);

/**
 * Bech32 is case-insensitive and QR codes often carry it in capitals;
 * base58 addresses are case-sensitive and kept as they are.
 */
export function normalizeAddress(input: string): string {
  const trimmed = input.trim();
  return /^bc1/i.test(trimmed) ? trimmed.toLowerCase() : trimmed;
}

/** The address's output type, or null when it is not a valid mainnet address. */
export function addressKind(input: string): ScriptKind | null {
  try {
    const { type } = address.decode(normalizeAddress(input));
    return isScriptKind(type) ? type : null;
  } catch {
    return null;
  }
}

export function isValidAddress(input: string): boolean {
  return addressKind(input) !== null;
}

/** Testnet, signet and regtest addresses, to explain why they're refused. */
export function isTestnetAddress(input: string): boolean {
  return /^(tb1|bcrt1|[mn2][1-9A-HJ-NP-Za-km-z]{25,})/i.test(input.trim());
}

export function outputScript(input: string): Uint8Array {
  return OutScript.encode(address.decode(normalizeAddress(input)));
}

/** The address an output script pays, or null for non-standard scripts. */
export function scriptAddress(
  script: Uint8Array
): { address: string; kind: ScriptKind } | null {
  try {
    const decoded = OutScript.decode(script);
    if (!isScriptKind(decoded.type)) {
      return null;
    }
    return { address: address.encode(decoded), kind: decoded.type };
  } catch {
    return null;
  }
}

/** The 20-byte key hash of a P2WPKH address. */
export function keyHash(input: string): Uint8Array | null {
  try {
    const decoded = address.decode(normalizeAddress(input));
    return decoded.type === "wpkh" ? decoded.hash : null;
  } catch {
    return null;
  }
}

export function dustLimit(kind: ScriptKind): number {
  return DUST_LIMIT[kind];
}

export function outputVsize(kind: ScriptKind): number {
  return OUTPUT_VSIZE[kind];
}

/** version, input and output counts, locktime, segwit marker and flag */
const TX_OVERHEAD_VSIZE = 10.5;

/**
 * A P2WPKH input with a 72-byte signature, the longest a low-S signature
 * gets, so estimates never fall short of the signed size.
 */
export const P2WPKH_INPUT_VSIZE = 68;

/** Upper bound on the vsize of a transaction spending P2WPKH inputs. */
export function estimateVsize(inputs: number, outputs: ScriptKind[]): number {
  const outputsVsize = outputs.reduce(
    (sum, kind) => sum + OUTPUT_VSIZE[kind],
    0
  );
  return Math.ceil(
    TX_OVERHEAD_VSIZE + inputs * P2WPKH_INPUT_VSIZE + outputsVsize
  );
}
