/**
 * Pops up a notice when an open wallet sees a new transaction, as Sparrow
 * does. Transactions already there when a wallet loads don't count.
 */
export function useSparrowNotifications() {
  const { list } = useSparrowWallets();
  const sparrow = useSparrow();
  const format = useSparrowFormat();
  const seen = new Map<string, Set<string>>();

  watch(
    () =>
      list.value.map((wallet) => ({
        id: wallet.id,
        loaded: wallet.loaded.value,
        name: wallet.stored.value?.name ?? "",
        txs: wallet.txs.value,
      })),
    (wallets) => {
      for (const wallet of wallets) {
        if (!wallet.loaded) {
          continue;
        }
        const known = seen.get(wallet.id);
        if (!known) {
          seen.set(wallet.id, new Set(wallet.txs.map((tx) => tx.txid)));
          continue;
        }
        for (const tx of wallet.txs) {
          if (known.has(tx.txid)) {
            continue;
          }
          known.add(tx.txid);
          const unit = format.unitFor(tx.amount);
          sparrow.notify(
            wallet.name,
            `New transaction: ${format.withUnit(tx.amount, unit)}`
          );
        }
      }
    }
  );
}
