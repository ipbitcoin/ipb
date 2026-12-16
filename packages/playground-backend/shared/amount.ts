import { SATS_PER_BTC } from "./policy";

/** "0.00100000" → 100000; null for anything that isn't a valid BTC amount. */
export function btcToSats(input: string): number | null {
  const match = /^(\d{0,8})(?:[.,](\d{0,8}))?$/.exec(input.trim());
  if (!match || (match[1] === "" && !match[2])) {
    return null;
  }
  const whole = Number(match[1] || "0");
  const fraction = Number((match[2] ?? "").padEnd(8, "0"));
  return whole * SATS_PER_BTC + fraction;
}

/** 100000 → "0.001": eight decimals at most, trailing zeros dropped. */
export function satsToBtc(sats: number): string {
  const sign = sats < 0 ? "-" : "";
  const abs = Math.abs(Math.round(sats));
  const whole = Math.floor(abs / SATS_PER_BTC);
  const fraction = String(abs % SATS_PER_BTC)
    .padStart(8, "0")
    .replace(/0+$/, "");
  return fraction ? `${sign}${whole}.${fraction}` : `${sign}${whole}`;
}
