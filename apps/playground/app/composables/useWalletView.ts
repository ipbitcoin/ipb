import { api } from "@ipb/playground-backend/api";
import {
  COINBASE_MATURITY,
  GAP_LIMIT,
} from "@ipb/playground-backend/shared/policy";
import type { HDKey } from "@scure/bip32";
import type { FunctionReturnType } from "convex/server";

import { addressAt, outpointOf } from "~/utils/wallet";
import type { Chain, Coin } from "~/utils/wallet";

type SyncResult = NonNullable<FunctionReturnType<typeof api.wallet.sync>>;
export type SyncedTx = SyncResult["txs"][number];

export interface WalletTx {
  txid: string;
  pending: boolean;
  confirmations: number;
  time: number;
  /** Net effect on the wallet, fee included: positive means received. */
  amount: number;
  direction: "in" | "out" | "self";
  fee: number;
  feeRate: number;
  vsize: number;
  coinbase: boolean;
  /** The wallet's own note for it: a BlueWallet memo, a Sparrow label. */
  memo: string;
  /** Unconfirmed, every input ours, nothing spends it yet: it can be bumped or cancelled. */
  replaceable: boolean;
  raw: SyncedTx;
}

export interface AddressInfo {
  address: string;
  chain: Chain;
  index: number;
  used: boolean;
  balance: number;
}

/** What a wallet keeps about its keys' use, in the playground store. */
export interface AccountUse {
  /** One past the highest receive and change indexes seen in use. */
  receiveUsed: number;
  changeUsed: number;
  /** Coins kept out of automatic coin selection, as "txid:vout". */
  frozen: string[];
}

/**
 * The live view of one BIP84 account, for any wallet app: it derives
 * addresses up to the gap limit past the last used one, follows their
 * coins and history on the playground node, and widens the window as
 * addresses get used. Only the account's public key is needed.
 */
export function createWalletView(options: {
  account: () => HDKey | null;
  use: () => AccountUse | undefined;
  /** The wallet's notes by txid. */
  notes: () => Record<string, string>;
  /** False keeps showing what the wallet last saw, as when offline. */
  live?: () => boolean;
}) {
  const addressCache = new Map<string, string>();
  let cachedFor: HDKey | null = null;
  function cachedAddress(account: HDKey, chain: Chain, index: number): string {
    if (cachedFor !== account) {
      addressCache.clear();
      cachedFor = account;
    }
    const key = `${chain}/${index}`;
    const known = addressCache.get(key);
    if (known) {
      return known;
    }
    const derived = addressAt(account, chain, index);
    addressCache.set(key, derived);
    return derived;
  }

  /** Every address up to the gap limit past the last used one, both chains. */
  const derived = computed(() => {
    const use = options.use();
    const account = options.account();
    if (!use || !account) {
      return [];
    }
    const list: { address: string; chain: Chain; index: number }[] = [];
    for (const [chain, used] of [
      [0, use.receiveUsed],
      [1, use.changeUsed],
    ] as const) {
      for (let index = 0; index < used + GAP_LIMIT; index += 1) {
        list.push({
          address: cachedAddress(account, chain, index),
          chain,
          index,
        });
      }
    }
    return list;
  });

  const paths = computed(
    () => new Map(derived.value.map((entry) => [entry.address, entry]))
  );

  const sync = useLiveQuery(api.wallet.sync, () =>
    derived.value.length > 0
      ? { addresses: derived.value.map((entry) => entry.address) }
      : null
  );

  /** What the wallet shows: the live result, or the last one while offline. */
  const shown = shallowRef<SyncResult | null | undefined>(sync.data.value);
  watch(
    [sync.data, () => options.live?.() ?? true],
    ([data, live]) => {
      // Offline keeps the last result, but a wallet opened offline still
      // gets its first one: Sparrow would load it from its wallet file.
      if (live || shown.value === undefined) {
        shown.value = data;
      }
    },
    { immediate: true }
  );

  const usedAddresses = computed(() => {
    const used = new Set<string>();
    for (const tx of shown.value?.txs ?? []) {
      for (const input of tx.inputs) {
        used.add(input.address);
      }
      for (const output of tx.outputs) {
        used.add(output.address);
      }
    }
    return used;
  });

  // Widen the window when the wallet sees its addresses in use.
  watch(usedAddresses, (used) => {
    const use = options.use();
    if (!use) {
      return;
    }
    let { receiveUsed, changeUsed } = use;
    for (const address of used) {
      const path = paths.value.get(address);
      if (path?.chain === 0) {
        receiveUsed = Math.max(receiveUsed, path.index + 1);
      } else if (path?.chain === 1) {
        changeUsed = Math.max(changeUsed, path.index + 1);
      }
    }
    if (receiveUsed !== use.receiveUsed) {
      use.receiveUsed = receiveUsed;
    }
    if (changeUsed !== use.changeUsed) {
      use.changeUsed = changeUsed;
    }
  });

  const tipHeight = computed(() => shown.value?.tipHeight ?? 0);
  const txById = computed(
    () => new Map((shown.value?.txs ?? []).map((tx) => [tx.txid, tx]))
  );

  const coins = computed<Coin[]>(() => {
    const frozen = new Set(options.use()?.frozen);
    const list: Coin[] = [];
    for (const utxo of shown.value?.utxos ?? []) {
      const path = paths.value.get(utxo.address);
      if (!path) {
        continue;
      }
      const tx = txById.value.get(utxo.txid);
      const confirmations =
        tx?.status === "confirmed" && tx.height !== undefined
          ? tipHeight.value - tx.height + 1
          : 0;
      list.push({
        address: utxo.address,
        chain: path.chain,
        confirmations,
        frozen: frozen.has(outpointOf(utxo)),
        immature:
          utxo.coinbaseHeight !== undefined &&
          tipHeight.value + 1 - utxo.coinbaseHeight < COINBASE_MATURITY,
        index: path.index,
        txid: utxo.txid,
        value: utxo.value,
        vout: utxo.vout,
      });
    }
    return list;
  });

  /** Coins automatic selection may use: mature and not frozen. */
  const spendable = computed(() =>
    coins.value.filter((coin) => !coin.immature && !coin.frozen)
  );

  const balance = computed(() =>
    coins.value.reduce((sum, coin) => sum + coin.value, 0)
  );
  const spendableBalance = computed(() =>
    spendable.value.reduce((sum, coin) => sum + coin.value, 0)
  );
  const pendingBalance = computed(() =>
    coins.value
      .filter((coin) => coin.confirmations === 0)
      .reduce((sum, coin) => sum + coin.value, 0)
  );

  const txs = computed<WalletTx[]>(() => {
    const own = paths.value;
    const notes = options.notes();
    return (shown.value?.txs ?? [])
      .map((tx) => {
        const received = tx.outputs
          .filter((output) => own.has(output.address))
          .reduce((sum, output) => sum + output.value, 0);
        const spent = tx.inputs
          .filter((input) => own.has(input.address))
          .reduce((sum, input) => sum + input.value, 0);
        const amount = received - spent;
        const allInputsOurs =
          tx.inputs.length > 0 &&
          tx.inputs.every((input) => own.has(input.address));
        const allOutputsOurs = tx.outputs.every((output) =>
          own.has(output.address)
        );
        let direction: WalletTx["direction"] = "in";
        if (spent > 0) {
          direction = allOutputsOurs ? "self" : "out";
        }
        const pending = tx.status !== "confirmed";
        return {
          amount,
          coinbase: tx.kind === "coinbase",
          confirmations:
            !pending && tx.height !== undefined
              ? tipHeight.value - tx.height + 1
              : 0,
          direction,
          fee: tx.fee,
          feeRate: tx.feeRate,
          memo: notes[tx.txid] ?? "",
          pending,
          raw: tx,
          replaceable: pending && allInputsOurs && !tx.hasChildren,
          time: tx.time,
          txid: tx.txid,
          vsize: tx.vsize,
        };
      })
      .toSorted(
        (a, b) => Number(b.pending) - Number(a.pending) || b.time - a.time
      );
  });

  function firstUnused(chain: Chain): string {
    for (const entry of derived.value) {
      if (entry.chain === chain && !usedAddresses.value.has(entry.address)) {
        return entry.address;
      }
    }
    return "";
  }

  const receiveAddress = computed(() => firstUnused(0));
  const changeAddress = computed(() => firstUnused(1));

  const addresses = computed<AddressInfo[]>(() =>
    derived.value
      .filter(
        (entry) => entry.chain === 0 || usedAddresses.value.has(entry.address)
      )
      .map((entry) => ({
        ...entry,
        balance: coins.value
          .filter((coin) => coin.address === entry.address)
          .reduce((sum, coin) => sum + coin.value, 0),
        used: usedAddresses.value.has(entry.address),
      }))
  );

  return {
    addresses,
    balance,
    changeAddress,
    coins,
    derived,
    loaded: computed(() => shown.value !== undefined),
    ownPath: (address: string) => paths.value.get(address),
    pendingBalance,
    receiveAddress,
    spendable,
    spendableBalance,
    tipHeight,
    txs,
    usedAddresses,
  };
}

/**
 * One runtime per wallet id, each in its own effect scope: created when a
 * wallet appears, stopped when it goes, so its subscription ends with it.
 */
export function createRuntimes<Runtime>(
  ids: () => string[],
  make: (id: string) => Runtime
) {
  const runtimes = shallowReactive(
    new Map<
      string,
      { scope: ReturnType<typeof effectScope>; runtime: Runtime }
    >()
  );

  watch(
    ids,
    (current) => {
      for (const id of current) {
        if (!runtimes.has(id)) {
          const scope = effectScope(true);
          const runtime = scope.run(() => make(id));
          if (runtime) {
            runtimes.set(id, { runtime, scope });
          }
        }
      }
      for (const [id, entry] of runtimes) {
        if (!current.includes(id)) {
          entry.scope.stop();
          runtimes.delete(id);
        }
      }
    },
    { immediate: true }
  );

  function wallet(id: string): Runtime | undefined {
    return runtimes.get(id)?.runtime;
  }

  const list = computed(() => ids().flatMap((id) => wallet(id) ?? []));

  return { list, wallet };
}
