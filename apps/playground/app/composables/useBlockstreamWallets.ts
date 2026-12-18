import type { HDKey } from "@scure/bip32";

import { accountFromXpub } from "~/utils/wallet";

import type { BlockstreamWallet } from "./usePlaygroundStore";

function createRuntime(walletId: string) {
  const store = usePlaygroundStore();
  const stored = computed<BlockstreamWallet | undefined>(() =>
    store.value.blockstream.wallets.find((wallet) => wallet.id === walletId)
  );

  // Every wallet follows its coins from the public key alone: a mobile
  // wallet's seed stays sealed until login, and a Jade's never leaves it.
  let accountCache: { xpub: string; account: HDKey | null } | undefined;
  const account = computed<HDKey | null>(() => {
    const xpub = stored.value?.xpub;
    if (!xpub) {
      return null;
    }
    if (accountCache?.xpub !== xpub) {
      const key = accountFromXpub(xpub);
      accountCache = { account: key ? markRaw(key) : null, xpub };
    }
    return accountCache.account;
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

export type BlockstreamRuntime = ReturnType<typeof createRuntime>;

function create() {
  const store = usePlaygroundStore();
  return createRuntimes(
    () => store.value.blockstream.wallets.map((wallet) => wallet.id),
    createRuntime
  );
}

let instance: ReturnType<typeof create> | undefined;

/** The live view of each Blockstream App wallet: coins, history, addresses. */
export function useBlockstreamWallets() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Blockstream wallets could not start");
  }
  return instance;
}
