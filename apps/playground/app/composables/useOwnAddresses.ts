/**
 * The next receive address of each of the user's wallets, to pay into one
 * with a tap: BlueWallet's, the wallets open in Sparrow, then the
 * Blockstream App's.
 */
export function useOwnAddresses() {
  const { list } = useWallets();
  const sparrow = useSparrowWallets();
  const blockstream = useBlockstreamWallets();

  return computed(() => [
    ...list.value.flatMap((wallet) => {
      const address = wallet.receiveAddress.value;
      const label = wallet.stored.value?.label;
      return address && label
        ? [{ address, app: "bluewallet" as const, id: wallet.id, label }]
        : [];
    }),
    ...sparrow.list.value.flatMap((wallet) => {
      const address = wallet.receiveAddress.value;
      const label = wallet.stored.value?.name;
      return address && label
        ? [{ address, app: "sparrow" as const, id: wallet.id, label }]
        : [];
    }),
    ...blockstream.list.value.flatMap((wallet) => {
      const address = wallet.receiveAddress.value;
      const label = wallet.stored.value?.name;
      return address && label
        ? [{ address, app: "blockstream" as const, id: wallet.id, label }]
        : [];
    }),
  ]);
}
