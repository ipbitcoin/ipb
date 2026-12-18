import { encodeUr } from "~/utils/ur";
import type { Ur } from "~/utils/ur";

import type { SparrowDevice, SparrowKeystore } from "./usePlaygroundStore";

/** The six views down the left of a wallet tab. */
export type SparrowFunction =
  | "transactions"
  | "send"
  | "receive"
  | "addresses"
  | "utxos"
  | "settings";

export const SPARROW_FUNCTIONS: readonly SparrowFunction[] = [
  "transactions",
  "send",
  "receive",
  "addresses",
  "utxos",
  "settings",
];

/** A transaction open in its own tab: a PSBT on its way, or one on chain. */
export interface TxTab {
  id: string;
  name: string;
  /** The wallet that made it or holds it, if open. */
  walletId: string | null;
  /** Set while it is a PSBT; cleared once broadcast. */
  psbt: string | null;
  /** Known once it is on the network, or when opened by id. */
  txid: string | null;
  /** A PSBT from the Send tab shows "Finalize Transaction for Signing" first. */
  finalized: boolean;
  /** Made on the Send tab: broadcasting it clears that wallet's form. */
  fromSend: boolean;
  /** The label its payments get once broadcast, by output address. */
  labels: Record<string, string>;
}

export interface PaymentDraft {
  id: number;
  address: string;
  label: string;
  /** As typed, in `unit`. */
  amount: string;
  unit: "btc" | "sats";
  max: boolean;
}

export interface SendForm {
  payments: PaymentDraft[];
  feeMode: "target" | "range" | "recent";
  /** Index into TARGET_BLOCKS. */
  target: number;
  /** sat/vB picked on the range slider. */
  rate: number;
  /** A fee typed by hand, in sats, replacing the rate. */
  fee: number | null;
  /** Coins that must be spent: picked in UTXOs, or a replaced transaction's. */
  required: string[];
  /** The unconfirmed transaction this one replaces (RBF). */
  replacing: { txid: string; fee: number; feeRate: number } | null;
}

/** A new wallet, until Apply saves it. */
export interface DraftWallet {
  id: string;
  name: string;
  keystore: Omit<SparrowKeystore, "sealed"> | null;
  /**
   * "watch": the xpub fields are open for an xpub to be pasted. "device":
   * a hardware wallet gave its key.
   */
  source: "seed" | "watch" | "device" | null;
}

export interface Notice {
  id: number;
  title: string;
  text: string;
}

let nextId = 1;

export function newPayment(unit: "btc" | "sats"): PaymentDraft {
  nextId += 1;
  return { address: "", amount: "", id: nextId, label: "", max: false, unit };
}

/** A dialog that one call opens and its answer closes. */
export interface Prompt<Props, Result> {
  props: Props;
  resolve: (result: Result | null) => void;
}

function createPrompt<Props, Result>() {
  const current = shallowRef<Prompt<Props, Result> | null>(null);
  function open(props: Props): Promise<Result | null> {
    current.value?.resolve(null);
    // oxlint-disable-next-line promise/avoid-new -- a dialog settles when its answer comes in, not from another promise.
    return new Promise((resolve) => {
      current.value = { props, resolve };
    });
  }
  function close(result: Result | null) {
    const prompt = current.value;
    current.value = null;
    prompt?.resolve(result);
  }
  return { close, current, open };
}

export type PasswordMode = "load" | "new" | "sign";

/** Where Add Keystore looks for keys: its three sources. */
export type KeystoreSource = "usb" | "airgapped" | "software";

/** What Add Keystore returns: seed words, or a hardware wallet's key. */
export type KeystoreResult =
  | { kind: "seed"; mnemonic: string; passphrase: string }
  | {
      kind: "device";
      fingerprint: string;
      xpub: string;
      device: SparrowDevice;
    };

/** What a connected device is asked to do from a transaction or Receive. */
export type DeviceTask =
  | { kind: "sign"; walletId: string; psbt: string }
  | { kind: "address"; walletId: string; chain: 0 | 1; index: number };

/** UR fragment sizes for Sparrow's QR density, in bytes. */
const DENSITY = { high: 1000, low: 80, medium: 400 } as const;
export type QrDensity = keyof typeof DENSITY;

export interface AlertProps {
  title: string;
  header: string;
  text: string;
  kind: "info" | "warning" | "error" | "confirm";
  confirm?: string;
  /** A second button that answers no; a confirm always has one. */
  cancel?: string;
}

function create() {
  const store = usePlaygroundStore();

  const drafts = ref<DraftWallet[]>([]);
  const txTabs = ref<TxTab[]>([]);
  /** The tab in front: a wallet or transaction tab id. */
  const selected = ref<string | null>(store.value.sparrow.open[0] ?? null);
  const functions = ref<Record<string, SparrowFunction>>({});
  const sends = ref<Record<string, SendForm>>({});
  /** The receive address each wallet shows, after "Get Next Address". */
  const receiveIndex = ref<Record<string, number>>({});
  /** Wallets whose password was entered this session. */
  const unlocked = ref<string[]>([]);
  const notices = ref<Notice[]>([]);

  const dialogs = {
    about: createPrompt<null, true>(),
    alert: createPrompt<AlertProps, true>(),
    device: createPrompt<DeviceTask, string>(),
    keystore: createPrompt<{ source: KeystoreSource }, KeystoreResult>(),
    name: createPrompt<{ rename: string | null }, string>(),
    open: createPrompt<null, string>(),
    password: createPrompt<{ mode: PasswordMode; wallet: string }, string>(),
    preferences: createPrompt<null, true>(),
    qr: createPrompt<{ title: string; text: string; ur?: Ur | null }, "scan">(),
    scan: createPrompt<null, string[]>(),
    seed: createPrompt<
      { mnemonic: string; passphrase: string; wallet: string },
      true
    >(),
    text: createPrompt<
      {
        title: string;
        header: string;
        text: string;
        editable: boolean;
        multiline?: boolean;
      },
      string
    >(),
    welcome: createPrompt<null, true>(),
  };

  /** The wallet's Send form; a new one has its amount in `unit`. */
  function sendForm(walletId: string, unit: "btc" | "sats"): SendForm {
    const known = sends.value[walletId];
    if (known) {
      return known;
    }
    const form: SendForm = {
      fee: null,
      feeMode: "target",
      payments: [newPayment(unit)],
      rate: 1,
      replacing: null,
      required: [],
      target: 2,
    };
    sends.value = { ...sends.value, [walletId]: form };
    return sends.value[walletId] ?? form;
  }

  /** Forgets what this session held for a wallet: its forms and views. */
  function forgetWallet(walletId: string) {
    const without = <Value>(record: Record<string, Value>) =>
      Object.fromEntries(
        Object.entries(record).filter(([id]) => id !== walletId)
      );
    sends.value = without(sends.value);
    functions.value = without(functions.value);
    receiveIndex.value = without(receiveIndex.value);
  }

  /** After a chain reset, nothing from the old chain is worth keeping. */
  function resetSession() {
    sends.value = {};
    receiveIndex.value = {};
    txTabs.value = [];
  }

  function clearSend(walletId: string) {
    sends.value = Object.fromEntries(
      Object.entries(sends.value).filter(([id]) => id !== walletId)
    );
  }

  function showFunction(walletId: string, value: SparrowFunction) {
    functions.value = { ...functions.value, [walletId]: value };
  }

  function functionOf(walletId: string): SparrowFunction {
    return functions.value[walletId] ?? "transactions";
  }

  /** View > QR density, for animated PSBTs. */
  const qrDensity = ref<QrDensity>("medium");
  function qrParts(ur: Ur): string[] {
    return encodeUr(ur, DENSITY[qrDensity.value]);
  }

  // A QR code Sparrow shows is in view of the playground's cameras, even
  // while another app has the screen on a phone.
  useShownQr(() => {
    const props = dialogs.qr.current.value?.props;
    if (!props) {
      return null;
    }
    return {
      app: "sparrow",
      label: props.ur ? "PSBT" : props.title,
      parts: props.ur ? qrParts(props.ur) : [props.text],
    };
  });

  function notify(title: string, text: string) {
    nextId += 1;
    const id = nextId;
    notices.value = [...notices.value.slice(-2), { id, text, title }];
    setTimeout(() => {
      notices.value = notices.value.filter((notice) => notice.id !== id);
    }, 6000);
  }

  return {
    clearSend,
    dialogs,
    drafts,
    forgetWallet,
    functionOf,
    notices,
    notify,
    qrDensity,
    qrParts,
    receiveIndex,
    resetSession,
    selected,
    sendForm,
    sends,
    showFunction,
    txTabs,
    unlocked,
  };
}

let instance: ReturnType<typeof create> | undefined;

/** The Sparrow clone's window: tabs, dialogs and each wallet's forms. */
export function useSparrow() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Sparrow could not start");
  }
  return instance;
}
