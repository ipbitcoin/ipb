import {
  addressKind,
  dustLimit,
  estimateVsize,
} from "@ipb/playground-backend/shared/address";
import type { ScriptKind } from "@ipb/playground-backend/shared/address";
import {
  INCREMENTAL_RELAY_FEE_RATE,
  MIN_RELAY_FEE_RATE,
} from "@ipb/playground-backend/shared/policy";
import { HDKey } from "@scure/bip32";
import {
  generateMnemonic,
  mnemonicToSeedSync,
  validateMnemonic,
} from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { NETWORK, p2wpkh, Transaction } from "@scure/btc-signer";

import { HARDENED } from "./ur";
import type { AccountKey } from "./ur";

/**
 * Wallet internals, all in the browser: BIP39 seeds, BIP84 native segwit
 * keys on the standard mainnet path, coin selection and signing. Only
 * addresses and signed transactions ever reach the backend.
 */

export const ACCOUNT_PATH = "m/84'/0'/0'";

/** BIP84 version bytes, so the account key exports as a zpub. */
const BIP84_VERSIONS = { private: 0x04_b2_43_0c, public: 0x04_b2_47_46 };

export type Chain = 0 | 1;

export function newMnemonic(): string {
  return generateMnemonic(wordlist, 128);
}

export function normalizeMnemonic(input: string): string {
  return input.trim().toLowerCase().split(/\s+/).join(" ");
}

export function isValidMnemonic(input: string): boolean {
  const words = normalizeMnemonic(input).split(" ");
  return (
    (words.length === 12 || words.length === 24) &&
    validateMnemonic(words.join(" "), wordlist)
  );
}

/** The seed's master key. Stretching the seed takes a moment: cache it. */
export function masterFor(mnemonic: string, passphrase = ""): HDKey {
  const seed = mnemonicToSeedSync(normalizeMnemonic(mnemonic), passphrase);
  return HDKey.fromMasterSeed(seed, BIP84_VERSIONS);
}

/** The m/84'/0'/0' account. Stretching the seed takes a moment: cache it. */
export function accountFor(mnemonic: string, passphrase = ""): HDKey {
  return masterFor(mnemonic, passphrase).derive(ACCOUNT_PATH);
}

/**
 * An account from its extended public key, as a zpub or an xpub. Null when
 * it isn't one, or isn't an account key (depth 3).
 */
export function accountFromXpub(input: string): HDKey | null {
  const text = input.trim();
  for (const versions of [BIP84_VERSIONS, undefined]) {
    try {
      const key = HDKey.fromExtendedKey(text, versions);
      if (key.depth !== 3 || key.privateKey || !key.publicKey) {
        return null;
      }
      return new HDKey({
        chainCode: key.chainCode ?? undefined,
        depth: key.depth,
        index: key.index,
        parentFingerprint: key.parentFingerprint,
        publicKey: key.publicKey,
        versions: BIP84_VERSIONS,
      });
    } catch {
      // Not this header: try the next.
    }
  }
  return null;
}

/** The account's public key with the standard xpub header, for descriptors. */
export function xpubOf(account: HDKey): string {
  return new HDKey({
    chainCode: account.chainCode ?? undefined,
    depth: account.depth,
    index: account.index,
    parentFingerprint: account.parentFingerprint,
    publicKey: account.publicKey ?? undefined,
  }).publicExtendedKey;
}

export function zpubOf(account: HDKey): string {
  return account.publicExtendedKey;
}

/** The m/84'/0'/0' account as a hardware wallet exports it, with its origin. */
export function accountKeyOf(master: HDKey): AccountKey {
  const account = master.derive(ACCOUNT_PATH);
  if (!account.publicKey || !account.chainCode) {
    throw new Error("No account key");
  }
  return {
    chainCode: account.chainCode,
    fingerprint: master.fingerprint.toString(16).padStart(8, "0"),
    parentFingerprint: account.parentFingerprint,
    path: [84 + HARDENED, HARDENED, HARDENED],
    publicKey: account.publicKey,
  };
}

/** An exported account key as a zpub, the way wallets here keep it. */
export function zpubOfKey(key: AccountKey): string {
  return new HDKey({
    chainCode: key.chainCode,
    depth: key.path.length,
    index: key.path.at(-1) ?? 0,
    parentFingerprint: key.parentFingerprint,
    publicKey: key.publicKey,
    versions: BIP84_VERSIONS,
  }).publicExtendedKey;
}

/** An address in groups of four characters, for checking it by eye. */
export function addressGroups(address: string): string[] {
  return address.match(/.{1,4}/g) ?? [];
}

export function nodeAt(account: HDKey, chain: Chain, index: number): HDKey {
  return account.deriveChild(chain).deriveChild(index);
}

export function addressAt(account: HDKey, chain: Chain, index: number): string {
  const { publicKey } = nodeAt(account, chain, index);
  const address = publicKey ? p2wpkh(publicKey, NETWORK).address : undefined;
  if (!address) {
    throw new Error(`No address at ${chain}/${index}`);
  }
  return address;
}

/** A coin the wallet can spend, with the key path that unlocks it. */
export interface Coin {
  txid: string;
  vout: number;
  value: number;
  address: string;
  chain: Chain;
  index: number;
  confirmations: number;
  immature: boolean;
  frozen: boolean;
}

export const outpointOf = (coin: { txid: string; vout: number }) =>
  `${coin.txid}:${coin.vout}`;

export interface Output {
  address: string;
  value: number;
}

export interface Plan {
  inputs: Coin[];
  outputs: Output[];
  fee: number;
  vsize: number;
}

export type PlanError = "insufficient" | "dust" | "invalid-address";

const CHANGE_KIND: ScriptKind = "wpkh";

export interface Payment {
  address: string;
  amount: number | "max";
}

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

/**
 * Coin selection for one payment, as BlueWallet does it: `planSpend`
 * with `coins` as the only candidates.
 */
export function planPayment(options: {
  coins: Coin[];
  to: string;
  amount: number | "max";
  feeRate: number;
  changeAddress: string;
}): Plan | PlanError {
  return planSpend({
    changeAddress: options.changeAddress,
    coins: options.coins,
    feeRate: options.feeRate,
    payments: [{ address: options.to, amount: options.amount }],
  });
}

/**
 * A replacement for an unconfirmed transaction of ours at `feeRate`.
 * "bump" keeps its payments and takes the extra fee from change (adding a
 * coin if needed); "cancel" sends everything back to `changeAddress`.
 * It pays more in total and per vbyte than the original, as full RBF
 * requires.
 */
export function planReplacement(options: {
  original: {
    fee: number;
    feeRate: number;
    inputs: { txid: string; vout: number; value: number; address: string }[];
    outputs: Output[];
  };
  mode: "bump" | "cancel";
  feeRate: number;
  ownPath: (address: string) => { chain: Chain; index: number } | undefined;
  extraCoins: Coin[];
  changeAddress: string;
}): Plan | PlanError {
  const { original, ownPath } = options;
  const inputs: Coin[] = [];
  for (const input of original.inputs) {
    const path = ownPath(input.address);
    if (!path) {
      return "insufficient";
    }
    inputs.push({
      ...input,
      ...path,
      confirmations: 0,
      frozen: false,
      immature: false,
    });
  }
  const replaced = { fee: original.fee, feeRate: original.feeRate };
  const payments: Payment[] = original.outputs
    .filter((output) => ownPath(output.address)?.chain !== 1)
    .map((output) => ({ address: output.address, amount: output.value }));
  if (options.mode === "bump" && payments.length > 0) {
    return planSpend({
      changeAddress: options.changeAddress,
      coins: options.extraCoins,
      feeRate: options.feeRate,
      payments,
      replaced,
      required: inputs,
    });
  }
  // Everything back to change: the original's coins, then more if they
  // can't cover the higher fee.
  const extras = options.extraCoins.toSorted((a, b) => b.value - a.value);
  let result: Plan | PlanError = "insufficient";
  for (let added = 0; added <= extras.length; added += 1) {
    result = planSpend({
      changeAddress: options.changeAddress,
      coins: [],
      feeRate: options.feeRate,
      payments: [{ address: options.changeAddress, amount: "max" }],
      replaced,
      required: [...inputs, ...extras.slice(0, added)],
    });
    if (result !== "insufficient") {
      return result;
    }
  }
  return result;
}

/** Signs a plan with the account's keys. Every input opts in to RBF. */
export function signPlan(
  account: HDKey,
  plan: Plan
): { hex: string; txid: string; vsize: number } {
  const tx = new Transaction();
  for (const coin of plan.inputs) {
    const { publicKey } = nodeAt(account, coin.chain, coin.index);
    if (!publicKey) {
      throw new Error("Missing public key");
    }
    tx.addInput({
      index: coin.vout,
      sequence: 0xff_ff_ff_fd,
      txid: coin.txid,
      witnessUtxo: {
        amount: BigInt(coin.value),
        script: p2wpkh(publicKey, NETWORK).script,
      },
    });
  }
  for (const output of plan.outputs) {
    tx.addOutputAddress(output.address, BigInt(output.value), NETWORK);
  }
  for (const [index, coin] of plan.inputs.entries()) {
    const { privateKey } = nodeAt(account, coin.chain, coin.index);
    if (!privateKey) {
      throw new Error("Missing private key");
    }
    tx.signIdx(privateKey, index);
  }
  tx.finalize();
  return { hex: tx.hex, txid: tx.id, vsize: tx.vsize };
}
