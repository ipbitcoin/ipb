import { TOKEN_PATTERN } from "@ipb/playground-backend/shared/bank";

import type { Currency } from "~/utils/format";
import { isSealedSeed } from "~/utils/seal";
import type { SealedSeed } from "~/utils/seal";

/**
 * Everything the playground keeps, in one versioned localStorage key.
 * Seeds live here in plain text: this is play money, and the apps say so.
 */

export type AppId =
  | "bluewallet"
  | "sparrow"
  | "blockstream"
  | "jade"
  | "bevolut"
  | "mempool"
  | "faucet"
  | "miner";

export const APP_IDS: readonly AppId[] = [
  "bluewallet",
  "sparrow",
  "blockstream",
  "jade",
  "bevolut",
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
  sealed: SealedSeed | null;
  /** A hardware wallet holds the keys instead: no seed here at all. */
  device: SparrowDevice | null;
}

/** A hardware keystore, as Sparrow's "Connected" or "Airgapped" wallet. */
export interface SparrowDevice {
  model: "jade";
  connection: "usb" | "airgapped";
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

/**
 * The Jade Plus's aluminium cases since June 2026: Stealth Black, Lunar
 * Silver, Genesis Grey, Sovereign Green and Rose Gold.
 */
export const JADE_COLOURS = [
  "black",
  "silver",
  "grey",
  "green",
  "rose",
] as const;
export type JadeColour = (typeof JADE_COLOURS)[number];

/** The hardware wallet: what it keeps in its flash, and its settings. */
export interface JadeDevice {
  /** Jade Plus; the Core (no camera, no battery) could come later. */
  model: "plus";
  colour: JadeColour;
  /** Six hex digits: it calls itself "Jade" and these over Bluetooth. */
  serial: string;
  /**
   * The wallet, sealed with the PIN and the PIN server's share of the
   * key; null until it is set up, and again once it is wiped.
   */
  sealed: SealedSeed | null;
  /** The PIN server's share, as Blockstream's server would keep it. */
  serverKey: string;
  /** Wrong PINs left before the wallet is erased: three, as on Jade. */
  attempts: number;
  /** How it meets its companion app, chosen at setup. */
  connection: "usb" | "bluetooth" | "qr" | null;
  /** Bluetooth on: chosen at setup, or in Settings. Off by default. */
  bluetooth: boolean;
  /** Ask for a BIP39 passphrase after the PIN. */
  passphrase: boolean;
  /** Minutes before it powers off when idle; 0 for never (10 by default). */
  idleTimeout: number;
  /** Screen brightness, 1 to 5. */
  brightness: number;
  /** Highlight colour: 0 Jade Green to 4 Open-Source Opal. */
  theme: number;
  /** Screen turned 180°, which swaps the two navigation buttons. */
  flipped: boolean;
  /** Animated QR codes: how much each frame holds, and how fast. */
  qrDensity: JadeLevel;
  qrSpeed: JadeLevel;
}

export type JadeLevel = "low" | "medium" | "high";

function readLevel(value: unknown): JadeLevel {
  return value === "low" || value === "high" ? value : "medium";
}

/** How a Blockstream App wallet holds its keys. */
export interface BlockstreamDevice {
  model: "jade";
  /** The Jade's six hex digits, as in "Jade EE8F98". */
  serial: string;
  /** How it pairs: Bluetooth, USB (desktop) or QR (air-gapped). */
  connection: "usb" | "bluetooth" | "qr";
}

/** A wallet in the Blockstream App: on this device, or watch-only for a Jade. */
export interface BlockstreamWallet {
  id: string;
  name: string;
  createdAt: number;
  /** The master key's fingerprint, 8 hex digits. */
  fingerprint: string;
  /** The BIP84 account key as a zpub: enough to follow the wallet. */
  xpub: string;
  /** A mobile wallet's seed, sealed with the app PIN. */
  sealed: SealedSeed | null;
  /** A Jade wallet: no seed here, only the device's public key. */
  device: BlockstreamDevice | null;
  /** The recovery phrase was written down and checked. */
  backedUp: boolean;
  /** Wrong app PINs left: three, then the PIN is forgotten. */
  attempts: number;
  receiveUsed: number;
  changeUsed: number;
  /** Coins left out of automatic selection, as "txid:vout". */
  frozen: string[];
  /** Notes, by txid. */
  memos: Record<string, string>;
}

/** The units the Blockstream App can show bitcoin in. */
export const BLOCKSTREAM_UNITS = [
  "btc",
  "mbtc",
  "ubtc",
  "bits",
  "sats",
] as const;
export type BlockstreamUnit = (typeof BLOCKSTREAM_UNITS)[number];

export type SparrowUnit = "auto" | "btc" | "sats";
export type SparrowUnitFormat = "dot" | "comma" | "space";

export interface PlaygroundState {
  bevolut: {
    /** 64 hex digits that name the account: whoever has them has it. */
    token: string;
    /** The parody notice was read and an account asked for. */
    introduced: boolean;
    hideBalance: boolean;
  };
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
  blockstream: {
    /** Phone or computer layout on a large screen; null until chosen. */
    layout: "mobile" | "desktop" | null;
    wallets: BlockstreamWallet[];
    unit: BlockstreamUnit;
    currency: Currency;
    /** Amounts shown as asterisks, in every wallet. */
    hideBalance: boolean;
    /** The analytics question was answered (it changes nothing here). */
    introduced: boolean;
  };
  jade: JadeDevice;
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
  const { device, seed, sealed } = value;
  return {
    derivation: text(value.derivation, "m/84'/0'/0'"),
    device:
      isRecord(device) &&
      device.model === "jade" &&
      (device.connection === "usb" || device.connection === "airgapped")
        ? { connection: device.connection, model: "jade" }
        : null,
    fingerprint:
      typeof value.fingerprint === "string" &&
      /^[0-9a-f]{8}$/.test(value.fingerprint)
        ? value.fingerprint
        : "00000000",
    label: text(value.label, "Keystore 1"),
    sealed: isSealedSeed(sealed)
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

function readBlockstreamWallet(value: unknown): BlockstreamWallet | null {
  if (!isRecord(value) || typeof value.xpub !== "string") {
    return null;
  }
  const { device, sealed } = value;
  // A wallet saved without the count has all its attempts.
  const attempts =
    typeof value.attempts === "number" ? count(value.attempts) : 3;
  return {
    attempts: Math.min(attempts, 3),
    backedUp: value.backedUp === true,
    changeUsed: count(value.changeUsed),
    createdAt: count(value.createdAt),
    device:
      isRecord(device) &&
      device.model === "jade" &&
      typeof device.serial === "string" &&
      (device.connection === "usb" ||
        device.connection === "bluetooth" ||
        device.connection === "qr")
        ? {
            connection: device.connection,
            model: "jade",
            serial: device.serial,
          }
        : null,
    fingerprint:
      typeof value.fingerprint === "string" &&
      /^[0-9a-f]{8}$/.test(value.fingerprint)
        ? value.fingerprint
        : "00000000",
    frozen: texts(value.frozen),
    id: text(value.id, crypto.randomUUID()),
    memos: textRecord(value.memos),
    name: text(value.name, "My Wallet"),
    receiveUsed: count(value.receiveUsed),
    sealed: isSealedSeed(sealed)
      ? { data: sealed.data, iv: sealed.iv, salt: sealed.salt }
      : null,
    xpub: value.xpub,
  };
}

function readBlockstream(value: unknown): PlaygroundState["blockstream"] {
  const blockstream = isRecord(value) ? value : {};
  const seen = new Set<string>();
  const wallets = (
    Array.isArray(blockstream.wallets)
      ? blockstream.wallets.flatMap(
          (wallet) => readBlockstreamWallet(wallet) ?? []
        )
      : []
  ).filter((wallet) => {
    if (seen.has(wallet.id)) {
      return false;
    }
    seen.add(wallet.id);
    return true;
  });
  const { layout, unit } = blockstream;
  return {
    currency: blockstream.currency === "USD" ? "USD" : "EUR",
    hideBalance: blockstream.hideBalance === true,
    introduced: blockstream.introduced === true,
    layout: layout === "mobile" || layout === "desktop" ? layout : null,
    unit: BLOCKSTREAM_UNITS.find((entry) => entry === unit) ?? "btc",
    wallets,
  };
}

function randomHex(bytes: number): string {
  return [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function readBevolut(value: unknown): PlaygroundState["bevolut"] {
  const bevolut = isRecord(value) ? value : {};
  const { token } = bevolut;
  return {
    hideBalance: bevolut.hideBalance === true,
    introduced: bevolut.introduced === true,
    token:
      typeof token === "string" && TOKEN_PATTERN.test(token)
        ? token
        : randomHex(32),
  };
}

function readJade(value: unknown): JadeDevice {
  const jade = isRecord(value) ? value : {};
  const { colour, connection, sealed } = jade;
  const attempts = typeof jade.attempts === "number" ? count(jade.attempts) : 3;
  const brightness = count(jade.brightness);
  const theme = count(jade.theme);
  // No attempts left with a wallet still there: the page closed during
  // the last PIN check, which was counted first. The wipe is still owed.
  const owed = attempts === 0;
  return {
    attempts: attempts >= 1 && attempts <= 3 ? attempts : 3,
    bluetooth: jade.bluetooth === true,
    brightness: brightness >= 1 && brightness <= 5 ? brightness : 5,
    colour: JADE_COLOURS.find((entry) => entry === colour) ?? "black",
    connection:
      !owed &&
      (connection === "usb" ||
        connection === "bluetooth" ||
        connection === "qr")
        ? connection
        : null,
    flipped: jade.flipped === true,
    idleTimeout:
      typeof jade.idleTimeout === "number" ? count(jade.idleTimeout) : 10,
    model: "plus",
    passphrase: !owed && jade.passphrase === true,
    qrDensity: readLevel(jade.qrDensity),
    qrSpeed: readLevel(jade.qrSpeed),
    sealed:
      !owed && isSealedSeed(sealed)
        ? { data: sealed.data, iv: sealed.iv, salt: sealed.salt }
        : null,
    serial:
      typeof jade.serial === "string" && /^[0-9A-F]{6}$/.test(jade.serial)
        ? jade.serial
        : randomHex(3).toUpperCase(),
    serverKey:
      typeof jade.serverKey === "string" &&
      /^[0-9a-f]{64}$/.test(jade.serverKey)
        ? jade.serverKey
        : randomHex(32),
    theme: theme <= 4 ? theme : 0,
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
    bevolut: readBevolut(null),
    blockstream: readBlockstream(null),
    bluewallet: { currency: "EUR", hidden: [], unit: "btc" },
    deviceId: crypto.randomUUID(),
    genesisHash: null,
    jade: readJade(null),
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
    bevolut: readBevolut(parsed.bevolut),
    blockstream: readBlockstream(parsed.blockstream),
    bluewallet: {
      currency: bluewallet.currency === "USD" ? "USD" : "EUR",
      hidden: texts(bluewallet.hidden),
      unit: unit === "sats" || unit === "fiat" ? unit : "btc",
    },
    deviceId: text(parsed.deviceId, state.deviceId),
    genesisHash:
      typeof parsed.genesisHash === "string" ? parsed.genesisHash : null,
    jade: readJade(parsed.jade),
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
