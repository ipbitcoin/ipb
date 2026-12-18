import type { Currency } from "~/utils/format";

/**
 * Everything the playground keeps, in one versioned localStorage key.
 * Seeds live here in plain text: this is play money, and the apps say so.
 */

export type AppId = "bluewallet" | "sparrow" | "mempool" | "faucet" | "miner";

export const APP_IDS: readonly AppId[] = [
  "bluewallet",
  "sparrow",
  "mempool",
  "faucet",
  "miner",
];

export interface StoredWallet {
  id: string;
  label: string;
  mnemonic: string;
  createdAt: number;
  /** One past the highest receive and change indexes seen in use. */
  receiveUsed: number;
  changeUsed: number;
  /** Coins kept out of automatic coin selection, as "txid:vout". */
  frozen: string[];
  /** Notes to self, by txid. */
  memos: Record<string, string>;
}

export type BalanceUnit = "btc" | "sats" | "fiat";

/** A Sparrow keystore: where the wallet's keys come from. */
export interface SparrowKeystore {
  label: string;
  /** The master key's fingerprint, 8 hex digits. */
  fingerprint: string;
  derivation: string;
  /** The account's extended public key, as a zpub. */
  xpub: string;
  /** Seed words and passphrase, when the wallet has no password. */
  seed: { mnemonic: string; passphrase: string } | null;
  /** The same, encrypted with the wallet's password. */
  sealed: { salt: string; iv: string; data: string } | null;
}

export interface SparrowWallet {
  id: string;
  name: string;
  createdAt: number;
  keystore: SparrowKeystore;
  receiveUsed: number;
  changeUsed: number;
  frozen: string[];
  /** Sparrow's private labels, by address, txid or "txid:vout". */
  labels: Record<string, string>;
}

export type SparrowUnit = "auto" | "btc" | "sats";
export type SparrowUnitFormat = "dot" | "comma" | "space";

export interface PlaygroundState {
  deviceId: string;
  /** The chain the wallets last saw; a new one means an admin reset it. */
  genesisHash: string | null;
  wallets: StoredWallet[];
  bluewallet: {
    unit: BalanceUnit;
    currency: Currency;
    /** Wallet ids whose balance is hidden. */
    hidden: string[];
  };
  sparrow: {
    wallets: SparrowWallet[];
    /** Wallet ids open as tabs, in order. */
    open: string[];
    unit: SparrowUnit;
    unitFormat: SparrowUnitFormat;
    currency: Currency;
    /** The status bar's server toggle. */
    online: boolean;
    hideAmounts: boolean;
    /** The welcome dialog was seen. */
    introduced: boolean;
  };
  minerAddress: string;
  open: AppId[];
}

const KEY = "ipb-playground:v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : 0;
}

function texts(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function isAppId(value: unknown): value is AppId {
  return APP_IDS.some((id) => id === value);
}

function textRecord(value: unknown): Record<string, string> {
  const record: Record<string, string> = {};
  if (isRecord(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (typeof item === "string") {
        record[key] = item;
      }
    }
  }
  return record;
}

function readKeystore(value: unknown): SparrowKeystore | null {
  if (!isRecord(value) || typeof value.xpub !== "string") {
    return null;
  }
  const { seed, sealed } = value;
  return {
    derivation: text(value.derivation, "m/84'/0'/0'"),
    fingerprint:
      typeof value.fingerprint === "string" &&
      /^[0-9a-f]{8}$/.test(value.fingerprint)
        ? value.fingerprint
        : "00000000",
    label: text(value.label, "Keystore 1"),
    sealed:
      isRecord(sealed) &&
      typeof sealed.salt === "string" &&
      typeof sealed.iv === "string" &&
      typeof sealed.data === "string"
        ? { data: sealed.data, iv: sealed.iv, salt: sealed.salt }
        : null,
    seed:
      isRecord(seed) && typeof seed.mnemonic === "string"
        ? { mnemonic: seed.mnemonic, passphrase: text(seed.passphrase) }
        : null,
    xpub: value.xpub,
  };
}

function readSparrowWallet(value: unknown): SparrowWallet | null {
  if (!isRecord(value)) {
    return null;
  }
  const keystore = readKeystore(value.keystore);
  if (!keystore) {
    return null;
  }
  return {
    changeUsed: count(value.changeUsed),
    createdAt: count(value.createdAt),
    frozen: texts(value.frozen),
    id: text(value.id, crypto.randomUUID()),
    keystore,
    labels: textRecord(value.labels),
    name: text(value.name, "Wallet"),
    receiveUsed: count(value.receiveUsed),
  };
}

function readSparrow(value: unknown): PlaygroundState["sparrow"] {
  const sparrow = isRecord(value) ? value : {};
  const seen = new Set<string>();
  // One wallet per id: tabs and runtimes are keyed by it.
  const wallets = (
    Array.isArray(sparrow.wallets)
      ? sparrow.wallets.flatMap((wallet) => readSparrowWallet(wallet) ?? [])
      : []
  ).filter((wallet) => {
    if (seen.has(wallet.id)) {
      return false;
    }
    seen.add(wallet.id);
    return true;
  });
  const ids = new Set(wallets.map((wallet) => wallet.id));
  const { unit, unitFormat } = sparrow;
  return {
    currency: sparrow.currency === "USD" ? "USD" : "EUR",
    hideAmounts: sparrow.hideAmounts === true,
    introduced: sparrow.introduced === true,
    online: sparrow.online !== false,
    open: [...new Set(texts(sparrow.open))].filter((id) => ids.has(id)),
    unit: unit === "btc" || unit === "sats" ? unit : "auto",
    unitFormat:
      unitFormat === "comma" || unitFormat === "space" ? unitFormat : "dot",
    wallets,
  };
}

function readWallet(value: unknown): StoredWallet | null {
  if (!isRecord(value) || typeof value.mnemonic !== "string") {
    return null;
  }
  return {
    changeUsed: count(value.changeUsed),
    createdAt: count(value.createdAt),
    frozen: texts(value.frozen),
    id: text(value.id, crypto.randomUUID()),
    label: text(value.label, "Wallet"),
    memos: textRecord(value.memos),
    mnemonic: value.mnemonic,
    receiveUsed: count(value.receiveUsed),
  };
}

function initialState(): PlaygroundState {
  return {
    bluewallet: { currency: "EUR", hidden: [], unit: "btc" },
    deviceId: crypto.randomUUID(),
    genesisHash: null,
    minerAddress: "",
    open: [],
    sparrow: readSparrow(null),
    wallets: [],
  };
}

function readState(raw: string | null): PlaygroundState {
  const state = initialState();
  if (!raw) {
    return state;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return state;
  }
  if (!isRecord(parsed)) {
    return state;
  }
  const bluewallet = isRecord(parsed.bluewallet) ? parsed.bluewallet : {};
  const unit = bluewallet.unit;
  return {
    bluewallet: {
      currency: bluewallet.currency === "USD" ? "USD" : "EUR",
      hidden: texts(bluewallet.hidden),
      unit: unit === "sats" || unit === "fiat" ? unit : "btc",
    },
    deviceId: text(parsed.deviceId, state.deviceId),
    genesisHash:
      typeof parsed.genesisHash === "string" ? parsed.genesisHash : null,
    minerAddress: text(parsed.minerAddress),
    open: Array.isArray(parsed.open) ? parsed.open.filter(isAppId) : [],
    sparrow: readSparrow(parsed.sparrow),
    wallets: Array.isArray(parsed.wallets)
      ? parsed.wallets.flatMap((wallet) => readWallet(wallet) ?? [])
      : [],
  };
}

function create() {
  const state = ref<PlaygroundState>(readState(localStorage.getItem(KEY)));
  let applyingRemote = false;

  watch(
    state,
    (value) => {
      if (!applyingRemote) {
        localStorage.setItem(KEY, JSON.stringify(value));
      }
    },
    { deep: true, immediate: true }
  );

  // Another tab of the same browser is the same person: follow its writes.
  window.addEventListener("storage", (event) => {
    if (event.key === KEY) {
      applyingRemote = true;
      state.value = readState(event.newValue);
      nextTick(() => {
        applyingRemote = false;
      });
    }
  });

  return state;
}

let instance: Ref<PlaygroundState> | undefined;

export function usePlaygroundStore(): Ref<PlaygroundState> {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Playground store could not start");
  }
  return instance;
}
