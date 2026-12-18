import { formatAmount, resolveUnit } from "~/utils/sparrow";

const FIAT_LOCALES = { comma: "de-DE", dot: "en-US", space: "fr-FR" } as const;

/** What an amount reads while View → Hide Amounts is on. */
const HIDDEN = "•••••";

/** Amounts, fiat values and dates the way Sparrow prints them. */
export function useSparrowFormat() {
  const store = usePlaygroundStore();
  const status = useChainStatus();
  const settings = computed(() => store.value.sparrow);

  /** BTC or sats: the View menu's choice, with Auto going by `reference`. */
  function unitFor(reference: number): "btc" | "sats" {
    return resolveUnit(settings.value.unit, reference);
  }

  /** "0.00100000" or "100,000"; dots while amounts are hidden. */
  function amount(sats: number, unit: "btc" | "sats"): string {
    if (settings.value.hideAmounts) {
      return HIDDEN;
    }
    return formatAmount(sats, unit, settings.value.unitFormat);
  }

  /** "0.00100000 BTC" or "100,000 sats". */
  function withUnit(sats: number, unit: "btc" | "sats"): string {
    if (settings.value.hideAmounts) {
      return HIDDEN;
    }
    return `${amount(sats, unit)} ${unit === "btc" ? "BTC" : "sats"}`;
  }

  const price = computed(() => {
    const prices = status.value?.prices;
    return settings.value.currency === "USD"
      ? (prices?.USD ?? null)
      : (prices?.EUR ?? null);
  });

  function fiat(sats: number): string {
    if (!price.value || settings.value.hideAmounts) {
      return "";
    }
    return new Intl.NumberFormat(FIAT_LOCALES[settings.value.unitFormat], {
      currency: settings.value.currency,
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
      style: "currency",
    }).format((sats / 100_000_000) * price.value);
  }

  /** "2026-12-17 14:05", in local time. */
  function date(time: number): string {
    const at = new Date(time);
    const pad = (value: number) => String(value).padStart(2, "0");
    return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ${pad(at.getHours())}:${pad(at.getMinutes())}`;
  }

  return { amount, date, fiat, price, unitFor, withUnit };
}
