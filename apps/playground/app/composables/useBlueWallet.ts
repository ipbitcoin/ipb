import type { PaymentRequest } from "@ipb/playground-backend/shared/bip21";

/** A screen of the BlueWallet clone, as in the real app's navigation stack. */
export type BwRoute =
  | { name: "wallets" }
  | { name: "add" }
  | { name: "backup"; walletId: string; fresh: boolean }
  | { name: "import" }
  | { name: "wallet"; walletId: string }
  | { name: "receive"; walletId: string }
  | { name: "send"; walletId: string; request?: PaymentRequest }
  | { name: "confirm"; walletId: string; draft: SendDraft }
  | {
      name: "success";
      walletId: string;
      amount: number;
      fee: number;
      txid: string;
    }
  | { name: "tx"; walletId: string; txid: string }
  | { name: "coins"; walletId: string }
  | { name: "walletSettings"; walletId: string }
  | { name: "addresses"; walletId: string }
  | { name: "settings" };

export interface SendDraft {
  to: string;
  /** Sats, or everything selected. */
  amount: number | "max";
  feeRate: number;
  memo: string;
  /** Outpoints picked in coin control; empty means automatic. */
  coins: string[];
}

function create() {
  const stack = ref<BwRoute[]>([{ name: "wallets" }]);
  /** Which way the last navigation went, for the slide animation. */
  const direction = ref<"forward" | "back">("forward");
  /** Coins picked in coin control, by wallet id. */
  const coinSelection = ref<Record<string, string[]>>({});

  const current = computed<BwRoute>(
    () => stack.value.at(-1) ?? { name: "wallets" }
  );

  function push(route: BwRoute) {
    direction.value = "forward";
    stack.value = [...stack.value, route];
  }

  function pop() {
    if (stack.value.length > 1) {
      direction.value = "back";
      stack.value = stack.value.slice(0, -1);
    }
  }

  /** Swaps the top screen, e.g. confirm → success, without a way back. */
  function replace(route: BwRoute) {
    direction.value = "forward";
    stack.value = [...stack.value.slice(0, -1), route];
  }

  /** Back to the wallets list, then on to `then` if given. */
  function reset(then?: BwRoute) {
    direction.value = "back";
    stack.value = then ? [{ name: "wallets" }, then] : [{ name: "wallets" }];
  }

  return {
    coinSelection,
    current,
    direction,
    pop,
    push,
    replace,
    reset,
    stack,
  };
}

let instance: ReturnType<typeof create> | undefined;

/** The BlueWallet clone's navigation, kept across locale switches. */
export function useBlueWallet() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("BlueWallet could not start");
  }
  return instance;
}
