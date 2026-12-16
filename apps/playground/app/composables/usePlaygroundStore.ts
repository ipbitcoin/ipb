import type { Currency } from "~/utils/format";

/**
 * Everything the playground keeps, in one versioned localStorage key.
 * Seeds live here in plain text: this is play money, and the apps say so.
 */

export type AppId = "bluewallet" | "mempool" | "faucet" | "miner";

export const APP_IDS: readonly AppId[] = [
  "bluewallet",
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

function readWallet(value: unknown): StoredWallet | null {
  if (!isRecord(value) || typeof value.mnemonic !== "string") {
    return null;
  }
  const memos: Record<string, string> = {};
  if (isRecord(value.memos)) {
    for (const [txid, memo] of Object.entries(value.memos)) {
      if (typeof memo === "string") {
        memos[txid] = memo;
      }
    }
  }
  return {
    changeUsed: count(value.changeUsed),
    createdAt: count(value.createdAt),
    frozen: texts(value.frozen),
    id: text(value.id, crypto.randomUUID()),
    label: text(value.label, "Wallet"),
    memos,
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
