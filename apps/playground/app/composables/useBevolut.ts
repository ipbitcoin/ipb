import { api } from "@ipb/playground-backend/api";
import { bankChallenge } from "@ipb/playground-backend/shared/bank";
import type { TradeSide } from "@ipb/playground-backend/shared/bank";
import type { FunctionReturnType } from "convex/server";

import type { AppId } from "./usePlaygroundStore";

export const BEVOLUT_TABS = [
  "home",
  "invest",
  "payments",
  "crypto",
  "points",
] as const;
export type BevolutTab = (typeof BEVOLUT_TABS)[number];

/** A withdrawal on its way through its steps. */
export interface BevolutTransfer {
  address: string;
  /** The wallet it belongs to, when it is one of the user's. */
  label?: string;
  /** The app that wallet is in. */
  app?: AppId;
  /** The amount a scanned payment request asked for. */
  asked?: number;
  sats?: number;
}

export type BevolutRoute =
  | { name: "tabs" }
  | { name: "asset" }
  | { name: "exchange"; side: TradeSide }
  | { name: "topUp" }
  | { name: "details" }
  | { name: "receive" }
  | { name: "send" }
  | { name: "sendAmount"; transfer: BevolutTransfer }
  | { name: "check"; transfer: BevolutTransfer }
  | { name: "review"; transfer: BevolutTransfer }
  | { name: "done"; done: BevolutDone }
  | { name: "transactions"; search?: boolean }
  | { name: "transaction"; id: string }
  | { name: "profile" }
  | { name: "fees" };

/** How a screen was left, for when the one above it is gone. */
interface BevolutPlace {
  scroll: number;
  /** What was typed into it, and the unit of that, if an amount. */
  text: string;
  unit: "btc" | "eur";
}

/** What the success screen says was done. */
export type BevolutDone =
  | { kind: "topUp"; cents: number }
  | { kind: TradeSide; cents: number; sats: number }
  | { kind: "withdrawal"; sats: number; txid: string };

export type BevolutAccount = NonNullable<
  FunctionReturnType<typeof api.bank.account>
>;
export type BevolutEntry = BevolutAccount["entries"][number];

/** Tries at opening an account, each with new work, before giving up. */
const OPEN_TRIES = 3;

function create() {
  const store = usePlaygroundStore();
  const status = useChainStatus();
  const convex = useConvexClient();
  const pow = usePow();

  const tab = ref<BevolutTab>("home");
  const stack = ref<BevolutRoute[]>([{ name: "tabs" }]);
  /** Which way the last navigation went, for the slide animation. */
  const direction = ref<"forward" | "back">("forward");
  const current = computed<BevolutRoute>(
    () => stack.value.at(-1) ?? { name: "tabs" }
  );

  const places = new WeakMap<BevolutRoute, BevolutPlace>();
  /** The top screen's place, new or as it was left. For its own setup. */
  function place(): BevolutPlace {
    const route = toRaw(current.value);
    const kept = places.get(route) ?? { scroll: 0, text: "", unit: "btc" };
    places.set(route, kept);
    return kept;
  }

  function push(route: BevolutRoute) {
    direction.value = "forward";
    stack.value = [...stack.value, route];
  }

  function pop() {
    if (stack.value.length > 1) {
      direction.value = "back";
      stack.value = stack.value.slice(0, -1);
    }
  }

  /** Swaps the top screen, without a way back to it. */
  function replace(route: BevolutRoute) {
    direction.value = "forward";
    stack.value = [...stack.value.slice(0, -1), route];
  }

  /** Drops every step taken, and shows how it ended. */
  function finish(done: BevolutDone) {
    direction.value = "forward";
    stack.value = [{ name: "tabs" }, { done, name: "done" }];
  }

  function home(to: BevolutTab = tab.value) {
    direction.value = "back";
    tab.value = to;
    stack.value = [{ name: "tabs" }];
  }

  /** The one message at the foot of the screen, by i18n key. */
  const toast = ref<{ id: number; key: string } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  function say(key: string) {
    clearTimeout(toastTimer);
    toast.value = { id: (toast.value?.id ?? 0) + 1, key };
    toastTimer = setTimeout(() => {
      toast.value = null;
    }, 2200);
  }

  const introduced = computed(() => store.value.bevolut.introduced);
  const token = computed(() => store.value.bevolut.token);
  // Undefined while loading; null when the account isn't open yet, or was
  // closed by a new chain.
  const { data: account, error: loadError } = useLiveQuery(
    api.bank.account,
    () => (introduced.value ? { token: token.value } : null)
  );

  /** The code of what stopped the account from opening, or "". */
  const openFailure = ref("");
  const opening = ref(false);

  function solve(challenge: string, bits: number): Promise<number> {
    // oxlint-disable-next-line promise/avoid-new -- the worker answers with a message.
    return new Promise((resolve) => {
      pow.start({ bits, challenge, onFound: resolve, once: true });
    });
  }

  /** Asks for the account once; the code it was refused with, or "". */
  async function tryToOpen(): Promise<string> {
    if (!status.value) {
      return "not-ready";
    }
    const { faucet, tipHash } = status.value;
    const challenge = bankChallenge(tipHash, token.value);
    const nonce = await solve(challenge, faucet.bits);
    try {
      const args = { nonce, tipHash, token: token.value };
      await convex.mutation(api.bank.open, args);
      return "";
    } catch (error) {
      return errorCode(error);
    }
  }

  async function open() {
    if (opening.value) {
      return;
    }
    opening.value = true;
    let tries = OPEN_TRIES;
    do {
      openFailure.value = await tryToOpen();
      tries -= 1;
      // Blocks went by meanwhile: work on the new one.
    } while (openFailure.value === "pow" && tries > 0);
    opening.value = false;
  }

  watch(
    () => introduced.value && account.value === null && Boolean(status.value),
    (missing) => {
      if (missing) {
        // Whatever screen was up belonged to an account that is gone.
        home("home");
        void open();
      }
    },
    { immediate: true }
  );

  return {
    account,
    current,
    direction,
    finish,
    home,
    introduced,
    loadError,
    open,
    openFailure,
    opening,
    place,
    pop,
    push,
    replace,
    say,
    stack,
    tab,
    toast,
    token,
  };
}

let instance: ReturnType<typeof create> | undefined;

/** Bevolut: its account and its navigation, kept while the page is open. */
export function useBevolut() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Bevolut could not start");
  }
  return instance;
}

function createChart() {
  return useLiveQuery(api.price.chart, () => ({ range: "1D" as const }));
}

let chartInstance: ReturnType<typeof createChart> | undefined;

/** The last day's price, shared by every screen that shows its change. */
export function useBevolutDay() {
  if (!chartInstance) {
    chartInstance = effectScope(true).run(createChart);
  }
  if (!chartInstance) {
    throw new Error("Bevolut's chart could not start");
  }
  const { data } = chartInstance;
  const status = useChainStatus();
  /** Euros per bitcoin now, or null until the server knows. */
  const price = computed(() => status.value?.prices.EUR ?? null);
  /** Euros the price moved in a day, and that as a fraction. */
  const change = computed(() => {
    const then = data.value?.points[0];
    return then && price.value
      ? { euros: price.value - then, ratio: price.value / then - 1 }
      : null;
  });
  return { change, chart: data, price };
}
