import { UNIT_INFO } from "~/utils/blockstream";

import type { BlockstreamUnit } from "./usePlaygroundStore";

/** What amounts read while the eye toggle hides them. */
const HIDDEN = "******";

/** Amounts, fiat values and dates the way the Blockstream App prints them. */
export function useBlockstreamFormat() {
  const { locale } = useI18n();
  const store = usePlaygroundStore();
  const status = useChainStatus();
  const settings = computed(() => store.value.blockstream);

  const price = computed(() => {
    const prices = status.value?.prices;
    return prices ? prices[settings.value.currency] : null;
  });
  const hidden = computed(() => settings.value.hideBalance);
  const unit = computed(() => settings.value.unit);
  const currency = computed(() => settings.value.currency);

  function number(value: number, decimals: number): string {
    return new Intl.NumberFormat(locale.value, {
      maximumFractionDigits: decimals,
      minimumFractionDigits: decimals,
    }).format(value);
  }

  /** The decimal separator of the site's language, for typed amounts. */
  const separator = computed(
    () =>
      new Intl.NumberFormat(locale.value)
        .formatToParts(1.5)
        .find((part) => part.type === "decimal")?.value ?? "."
  );

  function unitLabel(value: BlockstreamUnit = unit.value): string {
    return UNIT_INFO[value].label;
  }

  /** "0.00013654 BTC"; `signed` adds + or -; `always` ignores the eye. */
  function amount(
    sats: number,
    options: { unit?: BlockstreamUnit; signed?: boolean; always?: boolean } = {}
  ): string {
    if (hidden.value && !options.always) {
      return HIDDEN;
    }
    const info = UNIT_INFO[options.unit ?? unit.value];
    const text = `${number(Math.abs(sats) / info.sats, info.decimals)} ${info.label}`;
    if (options.signed) {
      return `${sats < 0 ? "-" : "+"}${text}`;
    }
    return sats < 0 ? `-${text}` : text;
  }

  /** "13.83 EUR", or empty while the price is unknown. */
  function fiat(sats: number, options: { always?: boolean } = {}): string {
    if (hidden.value && !options.always) {
      return HIDDEN;
    }
    if (!price.value) {
      return "";
    }
    return `${number((sats / 100_000_000) * price.value, 2)} ${currency.value}`;
  }

  /** The price of one bitcoin: "95,337.93 EUR". */
  const priceText = computed(() =>
    price.value ? `${number(price.value, 2)} ${currency.value}` : "—"
  );

  /** "1.76 sats / vbyte". */
  function feeRate(rate: number): string {
    return `${number(rate, rate % 1 === 0 ? 0 : 2)} sats / vbyte`;
  }

  /** "4 Mar 2025". */
  function date(time: number): string {
    return new Intl.DateTimeFormat(locale.value, {
      dateStyle: "medium",
    }).format(time);
  }

  /** "4 Mar 2025, 14:05". */
  function dateTime(time: number): string {
    return new Intl.DateTimeFormat(locale.value, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(time);
  }

  return {
    amount,
    currency,
    date,
    dateTime,
    feeRate,
    fiat,
    hidden,
    number,
    price,
    priceText,
    separator,
    unit,
    unitLabel,
  };
}
