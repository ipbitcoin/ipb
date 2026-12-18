import { buildPaymentUri } from "@ipb/playground-backend/shared/bip21";
import type { HDKey } from "@scure/bip32";
import type { InjectionKey } from "vue";

import { pause } from "~/utils/blockstream";
import { fingerprintHex } from "~/utils/psbt";
import { openSeed, sealSeed } from "~/utils/seal";
import type { Seed } from "~/utils/seal";
import {
  ACCOUNT_PATH,
  masterFor,
  normalizeMnemonic,
  zpubOf,
} from "~/utils/wallet";

import type { BlockstreamDevice } from "./usePlaygroundStore";

/**
 * The Blockstream App clone's navigation and session, shared by its two
 * layouts: switching between phone and computer keeps the screens, the
 * wallets and who is logged in. Kept outside any component, so a flow
 * survives the app leaving the screen on a phone.
 */

export type BlockstreamLayout = "mobile" | "desktop";
export type BlockstreamTab = "home" | "transact" | "security" | "settings";

export type BlockstreamRoute =
  | { name: "welcome" }
  | { name: "setup" }
  | { name: "restore" }
  /** Setting a PIN: for a new wallet, a restored one, or a new PIN. */
  | { name: "pin"; purpose: "create" | "restore" | "change"; mnemonic: string }
  | { name: "wallets" }
  | { name: "login"; walletId: string }
  | { name: "wallet"; tab: BlockstreamTab }
  | { name: "appSettings" }
  | { name: "walletDetails" }
  | { name: "backup" }
  | { name: "receive" }
  | { name: "send" }
  | { name: "amount" }
  | { name: "coins" }
  | { name: "confirm" }
  | { name: "qrSign" }
  | { name: "sent"; txid: string; amount: number }
  | { name: "tx"; txid: string }
  | { name: "jadeIntro" }
  | { name: "jadeSearch" }
  | { name: "qrUnlock"; after: "import" | "sign" }
  | { name: "importPubkey" };

export type BlockstreamRouteName = BlockstreamRoute["name"];

/** Screens that open in the right-hand drawer in the desktop layout. */
export const DRAWER_ROUTES: ReadonlySet<BlockstreamRouteName> = new Set([
  "amount",
  "coins",
  "confirm",
  "qrSign",
  "qrUnlock",
  "receive",
  "send",
  "sent",
  "tx",
  "walletDetails",
]);

/** Who is logged in. A mobile wallet's keys stay in memory until logout. */
export interface BlockstreamSession {
  walletId: string;
  seed: Seed | null;
  account: HDKey | null;
}

/** A message for the snackbar: an i18n key and its values. */
export interface BlockstreamSnack {
  id: number;
  key: string;
  params?: Record<string, string | number>;
}

const LAYOUT: InjectionKey<Readonly<Ref<BlockstreamLayout>>> =
  Symbol("blockstream-layout");
const IN_DRAWER: InjectionKey<boolean> = Symbol("blockstream-drawer");

/** The layout the app runs in, for the screens shared by both. */
export function provideBlockstreamLayout(
  layout: Readonly<Ref<BlockstreamLayout>>
) {
  provide(LAYOUT, layout);
}

export function useBlockstreamLayout(): Readonly<Ref<BlockstreamLayout>> {
  return inject(
    LAYOUT,
    computed((): BlockstreamLayout => "mobile")
  );
}

const statusLight = ref(false);

/**
 * Set while a light screen is up in the phone layout (its QR steps):
 * the phone frame's status bar turns dark on light to match.
 */
export function useBlockstreamStatusLight(): Ref<boolean> {
  return statusLight;
}

/** Marks the desktop drawer, so a screen's header offers to close it. */
export function provideBlockstreamDrawer() {
  provide(IN_DRAWER, true);
}

export function useBlockstreamInDrawer(): boolean {
  return inject(IN_DRAWER, false);
}

const MAX_ATTEMPTS = 3;

function create() {
  const store = usePlaygroundStore();
  const runtimes = useBlockstreamWallets();
  const settings = computed(() => store.value.blockstream);
  const status = useChainStatus();

  // Navigation: one stack for both layouts. The phone shows its top; the
  // computer shows the last full page, with any screens above it in a
  // drawer.

  function rootRoute(): BlockstreamRoute {
    return settings.value.wallets.length > 0
      ? { name: "wallets" }
      : { name: "welcome" };
  }

  const stack = ref<BlockstreamRoute[]>([rootRoute()]);
  /** Which way the last move went, for the slide animation. */
  const direction = ref<"forward" | "back">("forward");
  const current = computed<BlockstreamRoute>(
    () => stack.value.at(-1) ?? rootRoute()
  );

  function push(route: BlockstreamRoute) {
    direction.value = "forward";
    stack.value = [...stack.value, route];
  }

  function pop() {
    if (stack.value.length > 1) {
      direction.value = "back";
      stack.value = stack.value.slice(0, -1);
    }
  }

  /** Swaps the top screen, with no way back to it. */
  function replace(route: BlockstreamRoute) {
    direction.value = "forward";
    stack.value = [...stack.value.slice(0, -1), route];
  }

  function reset(routes: BlockstreamRoute[]) {
    direction.value = "back";
    stack.value = routes.length > 0 ? routes : [rootRoute()];
  }

  /** Shows a tab of the open wallet, closing whatever is above it. */
  function openTab(tab: BlockstreamTab) {
    const index = stack.value.findLastIndex((route) => route.name === "wallet");
    if (index === -1) {
      reset([{ name: "wallets" }, { name: "wallet", tab }]);
      return;
    }
    if (index < stack.value.length - 1) {
      direction.value = "back";
    }
    stack.value = [...stack.value.slice(0, index), { name: "wallet", tab }];
  }

  /** Closes the desktop drawer: every drawer screen on top of the page. */
  function closeDrawer() {
    let end = stack.value.length;
    while (
      end > 1 &&
      DRAWER_ROUTES.has(stack.value[end - 1]?.name ?? "wallets")
    ) {
      end -= 1;
    }
    if (end < stack.value.length) {
      direction.value = "back";
      stack.value = stack.value.slice(0, end);
    }
  }

  // Snackbar messages, translated where they are shown.
  const snack = ref<BlockstreamSnack | null>(null);
  let snackId = 0;
  let snackTimer: ReturnType<typeof setTimeout> | undefined;
  function toast(key: string, params?: Record<string, string | number>) {
    snackId += 1;
    snack.value = { id: snackId, key, params };
    clearTimeout(snackTimer);
    snackTimer = setTimeout(() => {
      snack.value = null;
    }, 3500);
  }

  /** Copies to the clipboard and says so. */
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast("blockstream.common.copied");
    } catch {
      toast("blockstream.common.copyFailed");
    }
  }

  // The session.

  const session = shallowRef<BlockstreamSession | null>(null);
  const wallet = computed(() => {
    const id = session.value?.walletId;
    return id
      ? settings.value.wallets.find((entry) => entry.id === id)
      : undefined;
  });
  const runtime = computed(() =>
    session.value ? runtimes.wallet(session.value.walletId) : undefined
  );
  /** "Welcome to Blockstream!" over Home, after a wallet is created. */
  const welcome = ref(false);

  /** Receive: which unused address is shown, and an amount to ask for. */
  const receive = ref<{ offset: number; amount: number | null }>({
    amount: null,
    offset: 0,
  });

  function enter(next: BlockstreamSession) {
    session.value = next;
    receive.value = { amount: null, offset: 0 };
    reset([{ name: "wallets" }, { name: "wallet", tab: "home" }]);
  }

  function logout() {
    session.value = null;
    welcome.value = false;
    reset([rootRoute()]);
  }

  // A wallet removed elsewhere (another tab, a reset) ends its session.
  watch(wallet, (value) => {
    if (session.value && !value) {
      logout();
    }
  });
  watch(
    () => settings.value.wallets.length,
    (count) => {
      const root = stack.value[0]?.name;
      if (count === 0 && !session.value && root === "wallets") {
        reset([{ name: "welcome" }]);
      } else if (count > 0 && stack.value.length === 1 && root === "welcome") {
        reset([{ name: "wallets" }]);
      }
    }
  );

  function find(walletId: string) {
    return settings.value.wallets.find((entry) => entry.id === walletId);
  }

  /** The mobile wallet a recovery phrase makes, if it is already here. */
  async function restoredWallet(mnemonic: string) {
    await pause();
    const xpub = zpubOf(
      masterFor(normalizeMnemonic(mnemonic)).derive(ACCOUNT_PATH)
    );
    return settings.value.wallets.find(
      (entry) => !entry.device && entry.xpub === xpub
    );
  }

  /**
   * Seals a new or restored wallet's seed with the PIN and logs in. A
   * restore replaces a wallet whose PIN was forgotten.
   */
  async function createWallet(options: {
    mnemonic: string;
    pin: string;
    name: string;
    backedUp: boolean;
  }): Promise<string> {
    const mnemonic = normalizeMnemonic(options.mnemonic);
    await pause();
    const master = masterFor(mnemonic);
    const account = master.derive(ACCOUNT_PATH);
    const xpub = zpubOf(account);
    const seed = { mnemonic, passphrase: "" };
    const sealed = await sealSeed(seed, options.pin);
    const known = settings.value.wallets.find(
      (entry) => !entry.device && entry.xpub === xpub
    );
    let id: string;
    if (known) {
      known.sealed = sealed;
      known.attempts = MAX_ATTEMPTS;
      known.backedUp ||= options.backedUp;
      ({ id } = known);
    } else {
      id = crypto.randomUUID();
      store.value.blockstream.wallets.push({
        attempts: MAX_ATTEMPTS,
        backedUp: options.backedUp,
        changeUsed: 0,
        createdAt: Date.now(),
        device: null,
        fingerprint: fingerprintHex(master.fingerprint),
        frozen: [],
        id,
        memos: {},
        name: options.name,
        receiveUsed: 0,
        sealed,
        xpub,
      });
    }
    enter({ account: markRaw(account), seed, walletId: id });
    return id;
  }

  /**
   * Logs in with the app PIN. A wrong one costs an attempt; after the
   * last, only the recovery phrase opens the wallet again.
   */
  async function login(
    walletId: string,
    pin: string
  ): Promise<"ok" | "wrong" | "locked"> {
    const target = find(walletId);
    if (!target?.sealed || target.attempts <= 0) {
      return "locked";
    }
    const seed = await openSeed(target.sealed, pin);
    if (!seed) {
      target.attempts = Math.max(0, target.attempts - 1);
      return target.attempts === 0 ? "locked" : "wrong";
    }
    target.attempts = MAX_ATTEMPTS;
    await pause();
    const account = masterFor(seed.mnemonic, seed.passphrase).derive(
      ACCOUNT_PATH
    );
    enter({ account: markRaw(account), seed, walletId });
    return "ok";
  }

  /** The seed again, for showing the recovery phrase: the PIN first. */
  async function checkPin(pin: string): Promise<Seed | null> {
    const sealed = wallet.value?.sealed;
    return sealed ? await openSeed(sealed, pin) : null;
  }

  async function changePin(pin: string): Promise<boolean> {
    const seed = session.value?.seed;
    const target = wallet.value;
    if (!seed || !target) {
      return false;
    }
    target.sealed = await sealSeed(seed, pin);
    target.attempts = MAX_ATTEMPTS;
    return true;
  }

  /** A Jade wallet opens watch-only: Jade is only needed to sign. */
  function openWatchOnly(walletId: string) {
    enter({ account: null, seed: null, walletId });
  }

  /** Opens a wallet from the list: at once if it is the one logged in. */
  function open(walletId: string) {
    const target = find(walletId);
    if (!target) {
      return;
    }
    if (session.value?.walletId === walletId) {
      reset([{ name: "wallets" }, { name: "wallet", tab: "home" }]);
    } else if (target.device) {
      openWatchOnly(walletId);
    } else {
      push({ name: "login", walletId });
    }
  }

  /** Adds a Jade's wallet, or updates the one with the same keys. */
  function addJadeWallet(
    key: { fingerprint: string; xpub: string },
    device: BlockstreamDevice,
    name: string
  ): string {
    const known = settings.value.wallets.find(
      (entry) => entry.device && entry.fingerprint === key.fingerprint
    );
    if (known) {
      known.device = device;
      known.xpub = key.xpub;
      return known.id;
    }
    const id = crypto.randomUUID();
    store.value.blockstream.wallets.push({
      attempts: MAX_ATTEMPTS,
      // Jade made its own backup when it was set up.
      backedUp: true,
      changeUsed: 0,
      createdAt: Date.now(),
      device,
      fingerprint: key.fingerprint,
      frozen: [],
      id,
      memos: {},
      name,
      receiveUsed: 0,
      sealed: null,
      xpub: key.xpub,
    });
    return id;
  }

  function renameWallet(walletId: string, name: string) {
    const target = find(walletId);
    if (target && name.trim()) {
      target.name = name.trim().slice(0, 40);
    }
  }

  function removeWallet(walletId: string) {
    store.value.blockstream.wallets = settings.value.wallets.filter(
      (entry) => entry.id !== walletId
    );
  }

  // Receive: the first unused address, or a later one after "refresh".

  const receiveEntry = computed(() => {
    const unused =
      runtime.value?.addresses.value.filter(
        (entry) => entry.chain === 0 && !entry.used
      ) ?? [];
    return unused[Math.min(receive.value.offset, unused.length - 1)];
  });
  /** What the receive QR holds: the address, or a payment request. */
  const receiveText = computed(() => {
    const address = receiveEntry.value?.address ?? "";
    const amount = receive.value.amount;
    return address && amount ? buildPaymentUri(address, { amount }) : address;
  });

  // The receive QR is in view of the playground's cameras while it is on
  // screen, even after a phone switches to another app.
  useShownQr(() =>
    current.value.name === "receive" && receiveText.value
      ? { app: "blockstream", label: "Address", parts: [receiveText.value] }
      : null
  );

  // The price as seen since the app started: the playground keeps no
  // history, so the chart only draws what this session saw.
  const prices = ref<{ time: number; value: number }[]>([]);
  watch(
    () =>
      [
        settings.value.currency,
        status.value?.prices?.[settings.value.currency] ?? null,
      ] as const,
    ([currency, value], old) => {
      const kept = old?.[0] === currency ? prices.value.slice(-199) : [];
      if (!value || kept.at(-1)?.value === value) {
        prices.value = kept;
        return;
      }
      prices.value = [...kept, { time: Date.now(), value }];
    },
    { immediate: true }
  );

  return {
    addJadeWallet,
    changePin,
    checkPin,
    closeDrawer,
    copy,
    createWallet,
    current,
    direction,
    find,
    login,
    logout,
    open,
    openTab,
    openWatchOnly,
    pop,
    prices,
    push,
    receive,
    receiveEntry,
    receiveText,
    removeWallet,
    renameWallet,
    replace,
    reset,
    restoredWallet,
    runtime,
    session,
    snack,
    stack,
    toast,
    wallet,
    welcome,
  };
}

let instance: ReturnType<typeof create> | undefined;

/** The Blockstream App clone: navigation, session and flows. */
export function useBlockstream() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Blockstream App could not start");
  }
  return instance;
}
