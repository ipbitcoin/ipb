import { addressKind } from "@ipb/playground-backend/shared/address";

type WalletApp = "bevolut" | "bluewallet" | "sparrow" | "blockstream";

function create() {
  const store = usePlaygroundStore();
  const status = useChainStatus();
  /** Wallet apps that have yet to tell the user about the reset. */
  const pending = ref<WalletApp[]>([]);

  // An admin reset starts a new chain: wallets keep their seeds, not their
  // coins, and notes about old transactions point at nothing.
  watch(
    () => status.value?.genesisHash,
    (genesis) => {
      if (!genesis) {
        return;
      }
      if (store.value.genesisHash && store.value.genesisHash !== genesis) {
        pending.value = ["bevolut", "bluewallet", "sparrow", "blockstream"];
        for (const wallet of store.value.wallets) {
          wallet.frozen = [];
          wallet.memos = {};
        }
        for (const wallet of store.value.blockstream.wallets) {
          wallet.frozen = [];
          wallet.memos = {};
        }
        // Sparrow's address labels still name the same addresses.
        for (const wallet of store.value.sparrow.wallets) {
          wallet.frozen = [];
          wallet.labels = Object.fromEntries(
            Object.entries(wallet.labels).filter(([key]) => addressKind(key))
          );
        }
      }
      store.value.genesisHash = genesis;
    },
    { immediate: true }
  );

  return pending;
}

let instance: Ref<WalletApp[]> | undefined;

/**
 * Whether the network was reset since `app` last looked, and a way to
 * dismiss its notice. Every wallet app starts the watch when it opens.
 */
export function useChainReset(app: WalletApp) {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Chain reset watch could not start");
  }
  const pending = instance;
  return {
    dismiss() {
      pending.value = pending.value.filter((entry) => entry !== app);
    },
    notice: computed(() => pending.value.includes(app)),
  };
}
