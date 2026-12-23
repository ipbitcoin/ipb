/** Amounts and dates the way Bevolut prints them, in the page's language. */
export function useBevolutFormat() {
  const { locale, localeProperties, t } = useI18n();
  /** "pt-PT", as plain "pt" formats the Brazilian way. */
  const language = computed(
    () => localeProperties.value.language ?? locale.value
  );
  const now = useNow();
  const store = usePlaygroundStore();
  /** Whether the user asked to keep balances off the screen. */
  const hidden = computed(() => store.value.bevolut.hideBalance);

  /** What the user has, or dots while balances are hidden. */
  function mask(amount: string): string {
    return hidden.value ? "••••" : amount;
  }

  /** "940 €", "2840,05 €": cents only when there are any. */
  function euros(cents: number, options: { signed?: boolean } = {}): string {
    const digits = cents % 100 === 0 ? 0 : 2;
    return new Intl.NumberFormat(language.value, {
      currency: "EUR",
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
      signDisplay: options.signed ? "exceptZero" : "auto",
      style: "currency",
    }).format(cents / 100);
  }

  /** The same split at the decimals, which big balances print smaller. */
  function euroParts(cents: number): { large: string; small: string } {
    if (cents % 100 === 0) {
      return { large: euros(cents), small: "" };
    }
    const parts = new Intl.NumberFormat(language.value, {
      currency: "EUR",
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
      style: "currency",
    }).formatToParts(cents / 100);
    const decimal = parts.findIndex((part) => part.type === "decimal");
    const join = (some: typeof parts) =>
      some.map((part) => part.value).join("");
    return {
      large: join(parts.slice(0, decimal)),
      small: join(parts.slice(decimal)),
    };
  }

  /** A price: whole euros. */
  function price(value: number | null): string {
    return value === null
      ? "—"
      : new Intl.NumberFormat(language.value, {
          currency: "EUR",
          maximumFractionDigits: 0,
          style: "currency",
        }).format(value);
  }

  /**
   * "0,00012345 BTC"; `short` rounds it, where there is little room, and
   * `bare` leaves out the unit, where it is already named.
   */
  function btc(
    sats: number,
    options: { bare?: boolean; short?: boolean; signed?: boolean } = {}
  ): string {
    const amount = new Intl.NumberFormat(language.value, {
      ...(options.short
        ? { maximumSignificantDigits: 4 }
        : { maximumFractionDigits: 8 }),
      signDisplay: options.signed ? "exceptZero" : "auto",
    }).format(sats / 100_000_000);
    return options.bare ? amount : `${amount}\u00A0BTC`;
  }

  function percent(ratio: number): string {
    return new Intl.NumberFormat(language.value, {
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
      signDisplay: "never",
      style: "percent",
    }).format(ratio);
  }

  function dayKey(time: number): string {
    return new Date(time).toDateString();
  }

  /** "Hoje", "Ontem", "12 de março", or with the year when it is another. */
  function day(time: number): string {
    if (dayKey(time) === dayKey(now.value)) {
      return t("bevolut.date.today");
    }
    if (dayKey(time) === dayKey(now.value - 86_400_000)) {
      return t("bevolut.date.yesterday");
    }
    return new Intl.DateTimeFormat(language.value, {
      day: "numeric",
      month: "long",
      ...(new Date(time).getFullYear() === new Date(now.value).getFullYear()
        ? {}
        : { year: "numeric" }),
    }).format(time);
  }

  /** "9:05" or "21:05": the 24-hour clock, in both languages. */
  function clock(time: number): string {
    return new Intl.DateTimeFormat(language.value, {
      hour: "numeric",
      hourCycle: "h23",
      minute: "2-digit",
    }).format(time);
  }

  /** "Hoje, 10:20", for a list. */
  function when(time: number): string {
    return `${day(time)}, ${clock(time)}`;
  }

  return {
    btc,
    clock,
    day,
    euroParts,
    euros,
    hidden,
    mask,
    percent,
    price,
    when,
  };
}
