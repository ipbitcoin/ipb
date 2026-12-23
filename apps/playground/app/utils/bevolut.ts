/** One of Bevolut's icons: solid shapes, lines, or both. */
interface Drawing {
  /** Solid shapes; what lies inside another is cut out of it. */
  fill?: string;
  /** Lines, `width` units thick. */
  lines?: string[];
  width?: number;
}

/** Heavy, mostly solid icons on a 24 px grid, drawn for the playground. */
const DRAWINGS = {
  back: {
    fill: "M10.6 6.6v10.8a.7.7 0 0 1-1.2.5l-6-5.2a1 1 0 0 1 0-1.4l6-5.2a.7.7 0 0 1 1.2.5z",
    lines: ["M10 12h9.8"],
    width: 3.4,
  },
  bank: {
    fill: "M11.3 3.2a1.4 1.4 0 0 1 1.4 0l8 4.6c1.1.7.7 2.4-.7 2.4H4c-1.4 0-1.8-1.7-.7-2.4z",
    lines: ["M6.4 13v3.2M12 13v3.2M17.6 13v3.2", "M4.2 20h15.6"],
    width: 2.6,
  },
  bars: {
    lines: ["M5.5 18.8v-4", "M12 18.8V5.5", "M18.5 18.8v-8"],
    width: 3.6,
  },
  bitcoin: {
    lines: [
      "M8.8 6.5v11",
      "M7 6.5h6.6a2.7 2.7 0 0 1 0 5.5H8.8h5.5a2.75 2.75 0 0 1 0 5.5H7",
      "M10.7 4v2.5M13.9 4v2.5M10.7 17.5V20M13.9 17.5V20",
    ],
    width: 2.5,
  },
  check: { lines: ["m5 12.5 4.7 4.7L19.2 7.2"], width: 3 },
  chevronRight: { lines: ["m9.5 6.5 5.5 5.5-5.5 5.5"], width: 2.6 },
  clock: {
    lines: [
      "M12 3.8a8.2 8.2 0 1 1 0 16.4 8.2 8.2 0 0 1 0-16.4",
      "M12 7.8V12l2.8 1.8",
    ],
  },
  close: { lines: ["m6 6 12 12", "M18 6 6 18"], width: 3 },
  copy: {
    fill: "M10.5 8h8a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 8 18.5v-8A2.5 2.5 0 0 1 10.5 8z",
    lines: ["M4.2 14V6.2a2 2 0 0 1 2-2H14"],
  },
  down: {
    fill: "M6.6 13.4h10.8a.7.7 0 0 1 .5 1.2l-5.2 6a1 1 0 0 1-1.4 0l-5.2-6a.7.7 0 0 1 .5-1.2z",
    lines: ["M12 14V4.2"],
    width: 3.4,
  },
  exchange: {
    fill: "M15.7 3.4v7.8a.6.6 0 0 0 1 .4L21 7.9a.8.8 0 0 0 0-1.2L16.7 3a.6.6 0 0 0-1 .4z M8.3 12.8v7.8a.6.6 0 0 1-1 .4L3 17.3a.8.8 0 0 1 0-1.2l4.3-3.7a.6.6 0 0 1 1 .4z",
    lines: ["M9.5 7.3h6.7", "M14.5 16.7H7.8"],
    width: 3,
  },
  eye: {
    fill: "M12 4.8c5 0 8.6 3.4 10.1 6.4.3.5.3 1.1 0 1.6-1.5 3-5.1 6.4-10.1 6.4S3.4 15.8 1.9 12.8a1.8 1.8 0 0 1 0-1.6c1.5-3 5.1-6.4 10.1-6.4z M12 7.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4z M12 9.9a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2z",
  },
  eyeOff: {
    lines: [
      "M2.8 9.2c1.9 3.3 5.2 5.3 9.2 5.3s7.3-2 9.2-5.3",
      "M12 14.8v3.6",
      "m6.3 13.6-2 3",
      "m17.7 13.6 2 3",
    ],
    width: 2.7,
  },
  home: {
    lines: [
      "M7.5 4.7v14.6h6.2a4.1 4.1 0 0 0 0-8.2H7.5h5.3a3.2 3.2 0 0 0 0-6.4z",
    ],
    width: 3,
  },
  info: {
    fill: "M12 2.8a9.2 9.2 0 1 1 0 18.4 9.2 9.2 0 0 1 0-18.4z M12 6.3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z M10.7 10.9v6.3h2.6v-6.3z",
  },
  invest: {
    fill: "M14.4 5h6.2a1 1 0 0 1 1 1v6.2a.8.8 0 0 1-1.3.6l-6.5-6.5a.8.8 0 0 1 .6-1.3z",
    lines: ["m3.8 17.6 5.5-5.3 3.8 3.5 5-5"],
    width: 3.3,
  },
  more: { lines: ["M5.2 12h.01", "M12 12h.01", "M18.8 12h.01"], width: 4.2 },
  percent: {
    lines: [
      "M6.2 17.8 17.8 6.2",
      "M7.3 5a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6",
      "M16.7 14.4a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6",
    ],
    width: 2.5,
  },
  plus: { lines: ["M12 4v16", "M4 12h16"], width: 3.3 },
  points: {
    fill: "M10.8 2.9a1.6 1.6 0 0 1 2.4 0l7.3 8a1.6 1.6 0 0 1 0 2.2l-7.3 8a1.6 1.6 0 0 1-2.4 0l-7.3-8a1.6 1.6 0 0 1 0-2.2z M10.7 8v8h2.6V8z",
  },
  profile: {
    fill: "M12 3.2a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2z M12 14c4.7 0 8 2.3 8.4 5.8.1.8-.5 1.4-1.3 1.4H4.9c-.8 0-1.4-.6-1.3-1.4C4 16.3 7.3 14 12 14z",
  },
  scan: {
    lines: [
      "M4 8.5V6a2 2 0 0 1 2-2h2.5",
      "M15.5 4H18a2 2 0 0 1 2 2v2.5",
      "M20 15.5V18a2 2 0 0 1-2 2h-2.5",
      "M8.5 20H6a2 2 0 0 1-2-2v-2.5",
      "M7.8 12h8.4",
    ],
    width: 2.6,
  },
  search: {
    lines: [
      "M10.7 4.2a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13",
      "m15.6 15.6 4.4 4.4",
    ],
    width: 2.6,
  },
  send: {
    fill: "M13.4 6.6v10.8a.7.7 0 0 0 1.2.5l6-5.2a1 1 0 0 0 0-1.4l-6-5.2a.7.7 0 0 0-1.2.5z",
    lines: ["M14 12H4.2"],
    width: 3.4,
  },
  shield: {
    fill: "M11.4 2.7a1.7 1.7 0 0 1 1.2 0L18.9 5A1.7 1.7 0 0 1 20 6.6v4.9c0 4.8-3.1 8-7.4 9.8-.4.2-.8.2-1.2 0C7.1 19.5 4 16.3 4 11.5V6.6A1.7 1.7 0 0 1 5.1 5z M7.3 12.3l3.6 3.6 5.9-6.3-1.8-1.7-4.1 4.5-1.8-1.9z",
  },
  snow: {
    lines: [
      "M12 3v18",
      "m4.2 7.5 15.6 9",
      "m19.8 7.5-15.6 9",
      "m9.5 4.5 2.5 2.5 2.5-2.5",
      "m9.5 19.5 2.5-2.5 2.5 2.5",
    ],
    width: 2.2,
  },
  warning: {
    fill: "M10.1 4a2.2 2.2 0 0 1 3.8 0l8 13.7a2.2 2.2 0 0 1-1.9 3.3H4a2.2 2.2 0 0 1-1.9-3.3z M10.7 8.6v5.6h2.6V8.6z M12 15.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8z",
  },
} satisfies Record<string, Drawing>;

export type BevolutIcon = keyof typeof DRAWINGS;

export const BEVOLUT_ICONS: Record<BevolutIcon, Drawing> = DRAWINGS;

/**
 * An amount as people write or paste it, "1.234,50 €", as the digits and
 * the one decimal mark that the fields work with: "1234,50". What isn't an
 * amount keeps what makes it not one. `group` is what the page's language
 * sets thousands apart with.
 */
export function plainAmount(
  text: string,
  unit: "btc" | "eur",
  group: "." | ","
): string {
  const amount = text.replaceAll(/[\s'’€₿]|eur|btc/gi, "");
  const at = Math.max(amount.lastIndexOf("."), amount.lastIndexOf(","));
  if (at === -1) {
    return amount;
  }
  const mark = amount.charAt(at);
  const whole = amount.slice(0, at);
  const rest = amount.slice(at + 1);
  const thousands =
    unit === "eur" &&
    mark === group &&
    rest.length === 3 &&
    /^[1-9]\d{0,2}$/.test(whole);
  if (thousands || whole.includes(mark)) {
    return amount.replaceAll(/[.,]/g, "");
  }
  return `${whole.replaceAll(/[.,]/g, "")}${mark}${rest}`;
}

/** "12,5" → 1250 cents; null for anything that isn't an amount yet. */
export function parseEuros(text: string): number | null {
  const match = /^(\d{0,9})(?:[.,](\d{0,2}))?$/.exec(text.trim());
  if (!match || (match[1] === "" && !match[2])) {
    return null;
  }
  return (
    Number(match[1] || "0") * 100 + Number((match[2] ?? "").padEnd(2, "0"))
  );
}
