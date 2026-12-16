import type { BalanceUnit } from "./usePlaygroundStore";

/** Amounts the way BlueWallet prints them, in the wallet's chosen unit. */
export function useBwFormat() {
  const { locale } = useI18n();
  const store = usePlaygroundStore();
  const status = useChainStatus();

  const price = computed(() => {
    const prices = status.value?.prices;
    return store.value.bluewallet.currency === "USD"
      ? (prices?.USD ?? null)
      : (prices?.EUR ?? null);
  });

  function inUnit(sats: number, unit: BalanceUnit): string {
    if (unit === "sats") {
      return `${formatSats(sats, locale.value)} sats`;
    }
    if (unit === "fiat") {
      return formatFiat(
        sats,
        price.value,
        store.value.bluewallet.currency,
        locale.value
      );
    }
    return `${formatBtc(sats)} BTC`;
  }

  function amount(sats: number, unit = store.value.bluewallet.unit): string {
    return inUnit(sats, unit);
  }

  function fiatOf(sats: number): string {
    return formatFiat(
      sats,
      price.value,
      store.value.bluewallet.currency,
      locale.value
    );
  }

  /** "+0.001" / "-0.0003", for transaction lists. */
  function signed(sats: number): string {
    const text = amount(Math.abs(sats));
    return sats >= 0 ? `+${text}` : `-${text}`;
  }

  return { amount, fiatOf, price, signed };
}
