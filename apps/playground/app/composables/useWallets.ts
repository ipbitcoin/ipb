import { api } from "@ipb/playground-backend/api";
import {
  COINBASE_MATURITY,
  GAP_LIMIT,
} from "@ipb/playground-backend/shared/policy";
import type { HDKey } from "@scure/bip32";

import { accountFor, addressAt, outpointOf } from "~/utils/wallet";
import type { Chain, Coin } from "~/utils/wallet";

import type { StoredWallet } from "./usePlaygroundStore";

interface SyncedTx {
  txid: string;
  status: "mempool" | "confirmed" | "replaced" | "expired";
  height?: number;
  time: number;
  fee: number;
  feeRate: number;
  vsize: number;
  kind: "user" | "faucet" | "bot" | "coinbase";
  inputs: { txid: string; vout: number; value: number; address: string }[];
  outputs: { address: string; value: number }[];
}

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
  memo: string;
  /** Every input is ours and it isn't confirmed: it can be bumped or cancelled. */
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

function createRuntime(walletId: string) {
  const store = usePlaygroundStore();
  const stored = computed<StoredWallet | undefined>(() =>
    store.value.wallets.find((wallet) => wallet.id === walletId)
  );

  // Stretching the seed is slow: once per wallet, kept out of reactivity.
  let accountCache: { mnemonic: string; account: HDKey } | undefined;
  const account = computed<HDKey | null>(() => {
    const mnemonic = stored.value?.mnemonic;
    if (!mnemonic) {
      return null;
    }
    if (accountCache?.mnemonic !== mnemonic) {
      accountCache = { account: accountFor(mnemonic), mnemonic };
    }
    return markRaw(accountCache.account);
  });

  const addressCache = new Map<string, string>();
  function cachedAddress(chain: Chain, index: number): string {
    const key = `${chain}/${index}`;
    const known = addressCache.get(key);
    if (known) {
      return known;
    }
    const derived = account.value ? addressAt(account.value, chain, index) : "";
    addressCache.set(key, derived);
    return derived;
  }

  /** Every address up to the gap limit past the last used one, both chains. */
  const derived = computed(() => {
    const wallet = stored.value;
    if (!wallet || !account.value) {
      return [];
    }
    const list: { address: string; chain: Chain; index: number }[] = [];
    for (const [chain, used] of [
      [0, wallet.receiveUsed],
      [1, wallet.changeUsed],
    ] as const) {
      for (let index = 0; index < used + GAP_LIMIT; index += 1) {
        list.push({ address: cachedAddress(chain, index), chain, index });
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

  const usedAddresses = computed(() => {
    const used = new Set<string>();
    for (const tx of sync.data.value?.txs ?? []) {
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
    const wallet = stored.value;
    if (!wallet) {
      return;
    }
    let receiveUsed = wallet.receiveUsed;
    let changeUsed = wallet.changeUsed;
    for (const address of used) {
      const path = paths.value.get(address);
      if (path?.chain === 0) {
        receiveUsed = Math.max(receiveUsed, path.index + 1);
      } else if (path?.chain === 1) {
        changeUsed = Math.max(changeUsed, path.index + 1);
      }
    }
    if (receiveUsed !== wallet.receiveUsed) {
      wallet.receiveUsed = receiveUsed;
    }
    if (changeUsed !== wallet.changeUsed) {
      wallet.changeUsed = changeUsed;
    }
  });

  const tipHeight = computed(() => sync.data.value?.tipHeight ?? 0);
  const txById = computed(
    () => new Map((sync.data.value?.txs ?? []).map((tx) => [tx.txid, tx]))
  );

  const coins = computed<Coin[]>(() => {
    const frozen = new Set(stored.value?.frozen);
    const list: Coin[] = [];
    for (const utxo of sync.data.value?.utxos ?? []) {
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
    const memos = stored.value?.memos ?? {};
    return (sync.data.value?.txs ?? [])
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
          memo: memos[tx.txid] ?? "",
          pending,
          raw: tx,
          replaceable: pending && allInputsOurs,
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
    account,
    addresses,
    balance,
    changeAddress,
    coins,
    id: walletId,
    loaded: computed(() => sync.data.value !== undefined),
    ownPath: (address: string) => paths.value.get(address),
    pendingBalance,
    receiveAddress,
    spendable,
    spendableBalance,
    stored,
    tipHeight,
    txs,
  };
}

export type WalletRuntime = ReturnType<typeof createRuntime>;

function create() {
  const store = usePlaygroundStore();
  const runtimes = shallowReactive(
    new Map<
      string,
      { scope: ReturnType<typeof effectScope>; runtime: WalletRuntime }
    >()
  );

  watch(
    () => store.value.wallets.map((entry) => entry.id),
    (ids) => {
      for (const id of ids) {
        if (!runtimes.has(id)) {
          const scope = effectScope(true);
          const runtime = scope.run(() => createRuntime(id));
          if (runtime) {
            runtimes.set(id, { runtime, scope });
          }
        }
      }
      for (const [id, entry] of runtimes) {
        if (!ids.includes(id)) {
          entry.scope.stop();
          runtimes.delete(id);
        }
      }
    },
    { immediate: true }
  );

  function wallet(id: string): WalletRuntime | undefined {
    return runtimes.get(id)?.runtime;
  }

  const list = computed(() =>
    store.value.wallets.flatMap((stored) => wallet(stored.id) ?? [])
  );

  return { list, wallet };
}

let instance: ReturnType<typeof create> | undefined;

/** Every wallet's live view: coins, history, balances and addresses. */
export function useWallets() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Wallets could not start");
  }
  return instance;
}
