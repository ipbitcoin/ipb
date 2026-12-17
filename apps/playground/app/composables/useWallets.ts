import type { HDKey } from "@scure/bip32";

import { accountFor } from "~/utils/wallet";

import type { StoredWallet } from "./usePlaygroundStore";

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

  return {
    ...createWalletView({
      account: () => account.value,
      notes: () => stored.value?.memos ?? {},
      use: () => stored.value,
    }),
    account,
    id: walletId,
    stored,
  };
}

export type WalletRuntime = ReturnType<typeof createRuntime>;

function create() {
  const store = usePlaygroundStore();
  return createRuntimes(
    () => store.value.wallets.map((entry) => entry.id),
    createRuntime
  );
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
