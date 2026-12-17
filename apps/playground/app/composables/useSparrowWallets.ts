import type { HDKey } from "@scure/bip32";

import { watchAccount } from "~/utils/sparrow";

import type { SparrowWallet } from "./usePlaygroundStore";

function createRuntime(walletId: string) {
  const store = usePlaygroundStore();
  const stored = computed<SparrowWallet | undefined>(() =>
    store.value.sparrow.wallets.find((wallet) => wallet.id === walletId)
  );

  // The account's public key: all a wallet needs to follow its coins.
  let accountCache: { xpub: string; account: HDKey | null } | undefined;
  const account = computed<HDKey | null>(() => {
    const xpub = stored.value?.keystore.xpub;
    if (!stored.value || !xpub) {
      return null;
    }
    if (accountCache?.xpub !== xpub) {
      const key = watchAccount(stored.value.keystore);
      accountCache = { account: key ? markRaw(key) : null, xpub };
    }
    return accountCache.account;
  });

  return {
    ...createWalletView({
      account: () => account.value,
      live: () => store.value.sparrow.online,
      notes: () => stored.value?.labels ?? {},
      use: () => stored.value,
    }),
    account,
    id: walletId,
    stored,
  };
}

export type SparrowRuntime = ReturnType<typeof createRuntime>;

function create() {
  const store = usePlaygroundStore();
  const { unlocked } = useSparrow();
  // Like Sparrow, only open wallets load and follow the server, and a
  // wallet with a password only once it is unlocked.
  return createRuntimes(
    () =>
      store.value.sparrow.open.filter((id) => {
        const wallet = store.value.sparrow.wallets.find(
          (entry) => entry.id === id
        );
        return !wallet?.keystore.sealed || unlocked.value.includes(id);
      }),
    createRuntime
  );
}

let instance: ReturnType<typeof create> | undefined;

/** The live view of each open Sparrow wallet. */
export function useSparrowWallets() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Sparrow wallets could not start");
  }
  return instance;
}
