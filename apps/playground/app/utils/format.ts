import { satsToBtc } from "@ipb/playground-backend/shared/amount";

export type Currency = "EUR" | "USD";

/** 100000 → "0.001"; with `fixed`, "0.00100000" as explorers print it. */
export function formatBtc(
  sats: number,
  options: { fixed?: boolean; locale?: string } = {}
): string {
  if (options.locale) {
    return new Intl.NumberFormat(options.locale, {
      maximumFractionDigits: 8,
      minimumFractionDigits: options.fixed ? 8 : 0,
    }).format(sats / 100_000_000);
  }
  if (options.fixed) {
    const sign = sats < 0 ? "-" : "";
    return `${sign}${(Math.abs(sats) / 100_000_000).toFixed(8)}`;
  }
  return satsToBtc(sats);
}

export function formatSats(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

export function formatFiat(
  value: number,
  price: number | null | undefined,
  currency: Currency,
  locale: string
): string {
  if (!price) {
    return "—";
  }
  return new Intl.NumberFormat(locale, {
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    style: "currency",
  }).format((value / 100_000_000) * price);
}

export function formatNumber(
  value: number,
  locale: string,
  digits = 0
): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: digits,
  }).format(value);
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
  ["second", 1000],
];

/** "há 2 minutos" / "2 minutes ago"; future times read "in …". */
export function relativeTime(
  time: number,
  now: number,
  locale: string
): string {
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const diff = time - now;
  for (const [unit, size] of UNITS) {
    if (Math.abs(diff) >= size || unit === "second") {
      return format.format(Math.round(diff / size), unit);
    }
  }
  return format.format(0, "second");
}

/** "1:05" until a moment, never negative. */
/** A time of day, such as 14:05. */
export function formatClock(time: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(time);
}

export function countdown(until: number, now: number): string {
  const total = Math.max(0, Math.round((until - now) / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function shortHash(hash: string, size = 8): string {
  return hash.length <= size * 2 + 1
    ? hash
    : `${hash.slice(0, size)}…${hash.slice(-size)}`;
}

export function formatVbytes(value: number, locale: string): string {
  if (value >= 1_000_000) {
    return `${formatNumber(value / 1_000_000, locale, 2)} MvB`;
  }
  if (value >= 1000) {
    return `${formatNumber(value / 1000, locale, 1)} kvB`;
  }
  return `${formatNumber(value, locale)} vB`;
}

/** 1234567 → "1.23 MH/s". */
export function formatHashrate(value: number, locale: string): string {
  if (value >= 1_000_000) {
    return `${formatNumber(value / 1_000_000, locale, 2)} MH/s`;
  }
  if (value >= 1000) {
    return `${formatNumber(value / 1000, locale, 1)} kH/s`;
  }
  return `${formatNumber(value, locale)} H/s`;
}
