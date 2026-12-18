import { wordlist } from "@scure/bip39/wordlists/english.js";

import type { BlockstreamUnit } from "~/composables/usePlaygroundStore";

/**
 * Pure helpers for the Blockstream App clone: its bitcoin units, address
 * grouping, the recovery phrase keyboard and check, and pairing codes.
 */

/** Sats in one of each unit, and the decimals the app shows. */
export const UNIT_INFO: Record<
  BlockstreamUnit,
  { label: string; sats: number; decimals: number }
> = {
  bits: { decimals: 2, label: "bits", sats: 100 },
  btc: { decimals: 8, label: "BTC", sats: 100_000_000 },
  mbtc: { decimals: 5, label: "mBTC", sats: 100_000 },
  sats: { decimals: 0, label: "sats", sats: 1 },
  ubtc: { decimals: 2, label: "µBTC", sats: 100 },
};

/** A typed amount in `unit` as sats; null when it isn't a valid amount. */
export function parseUnitAmount(
  text: string,
  unit: BlockstreamUnit
): number | null {
  const match = /^(\d*)(?:[.,](\d*))?$/.exec(text.trim());
  const info = UNIT_INFO[unit];
  if (!match) {
    return null;
  }
  const whole = match[1] ?? "";
  const fraction = match[2] ?? "";
  if ((!whole && !fraction) || fraction.length > info.decimals) {
    return null;
  }
  const step = info.sats / 10 ** info.decimals;
  const sats =
    Number(whole || "0") * info.sats +
    Number(fraction.padEnd(info.decimals, "0") || "0") * step;
  return Number.isSafeInteger(sats) ? sats : null;
}

/** Sats as an editable number in `unit`: no grouping, no trailing zeros. */
export function unitInput(
  sats: number,
  unit: BlockstreamUnit,
  separator: string
): string {
  const info = UNIT_INFO[unit];
  const whole = Math.floor(sats / info.sats);
  const rest = sats % info.sats;
  if (rest === 0 || info.decimals === 0) {
    return String(whole);
  }
  const step = info.sats / 10 ** info.decimals;
  const fraction = String(Math.round(rest / step))
    .padStart(info.decimals, "0")
    .replace(/0+$/, "");
  return `${whole}${separator}${fraction}`;
}

/** An address in groups of four characters, for checking it by eye. */
export function addressGroups(address: string): string[] {
  return address.match(/.{1,4}/g) ?? [];
}

/** A random integer below `max`, from the browser's secure source. */
export function randomBelow(max: number): number {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return value % max;
}

/** A shuffled copy of `items`. */
export function shuffled<Item>(items: readonly Item[]): Item[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = randomBelow(index + 1);
    const here = copy[index];
    const there = copy[other];
    if (here !== undefined && there !== undefined) {
      copy[index] = there;
      copy[other] = here;
    }
  }
  return copy;
}

// The recovery phrase keyboard: BIP39 words are known by their first
// letters, so the keyboard only offers keys that lead to a word.

export function isBip39Word(word: string): boolean {
  return wordlist.includes(word);
}

/** BIP39 words that start with `prefix`, at most `limit`. */
export function wordsStartingWith(prefix: string, limit = 6): string[] {
  if (!prefix) {
    return [];
  }
  const found: string[] = [];
  for (const word of wordlist) {
    if (word.startsWith(prefix)) {
      found.push(word);
      if (found.length >= limit) {
        break;
      }
    }
  }
  return found;
}

/** Letters that can follow `prefix` in some BIP39 word. */
export function nextLetters(prefix: string): Set<string> {
  const letters = new Set<string>();
  for (const word of wordlist) {
    if (word.length > prefix.length && word.startsWith(prefix)) {
      letters.add(word.charAt(prefix.length));
    }
  }
  return letters;
}

export interface QuizRound {
  /** The word's place in the phrase, from 0. */
  position: number;
  choices: string[];
}

/**
 * The recovery phrase check: one word from each quarter of the phrase,
 * each with three other BIP39 words to choose from.
 */
export function quizRounds(words: readonly string[]): QuizRound[] {
  const quarter = Math.max(1, Math.floor(words.length / 4));
  return [0, 1, 2, 3].map((part) => {
    const position = part * quarter + randomBelow(quarter);
    const answer = words[position] ?? "";
    const decoys = new Set<string>();
    while (decoys.size < 3) {
      const word = wordlist[randomBelow(wordlist.length)] ?? "";
      if (word && word !== answer && !words.includes(word)) {
        decoys.add(word);
      }
    }
    return { choices: shuffled([answer, ...decoys]), position };
  });
}

/** Four positions in order, for the desktop check with typed words. */
export function quizPositions(count: number): number[] {
  const quarter = Math.max(1, Math.floor(count / 4));
  return [0, 1, 2, 3].map((part) => part * quarter + randomBelow(quarter));
}

/** Six digits, as both screens show them while pairing over Bluetooth. */
export function pairingCode(): string {
  return String(randomBelow(1_000_000)).padStart(6, "0");
}

/** Lets the screen paint (a spinner) before slow work blocks it. */
export function pause(ms = 30): Promise<void> {
  // oxlint-disable-next-line promise/avoid-new -- a timer, not another promise.
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// Thin line icons in the spirit of Phosphor's Regular weight, which the
// real app uses; drawn here for the playground on a 24 px grid.

function circle(x: number, y: number, radius: number): string {
  return `M${x + radius} ${y}a${radius} ${radius} 0 1 1-${radius * 2} 0 ${radius} ${radius} 0 0 1 ${radius * 2} 0z`;
}

/** A gear with eight teeth around a ring. */
function gear(): string {
  const teeth = 8;
  const step = (Math.PI * 2) / teeth;
  const points: string[] = [];
  for (let tooth = 0; tooth < teeth; tooth += 1) {
    const middle = tooth * step;
    for (const [radius, offset] of [
      [7, -0.3],
      [9.5, -0.16],
      [9.5, 0.16],
      [7, 0.3],
    ] as const) {
      const angle = middle + offset * step;
      const x = (12 + radius * Math.cos(angle)).toFixed(2);
      const y = (12 + radius * Math.sin(angle)).toFixed(2);
      points.push(`${points.length === 0 ? "M" : "L"}${x} ${y}`);
    }
  }
  return `${points.join("")}Z`;
}

export const BLOCKSTREAM_ICONS = {
  arrowLeft: ["M20 12H4", "M10 6l-6 6 6 6"],
  arrowUpRight: ["M7 17 17 7", "M9 7h8v8"],
  backspace: [
    "M8.5 5.5H20a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H8.5L3 12z",
    "M11.5 9.5l5 5",
    "M16.5 9.5l-5 5",
  ],
  binoculars: [
    circle(6.5, 16.5, 3.5),
    circle(17.5, 16.5, 3.5),
    "M10 16h4",
    "M3 16.5 5.6 6.2a2 2 0 0 1 3.9.5V13",
    "M21 16.5 18.4 6.2a2 2 0 0 0-3.9.5V13",
  ],
  bluetooth: ["M7 7.5l10 9L12 21V3l5 4.5-10 9"],
  camera: [
    "M4 8.5h3.2L8.7 6h6.6l1.5 2.5H20a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z",
    circle(12, 14, 3.5),
  ],
  cart: [
    "M2.5 4h2.6l2.3 11h10.2l2.2-8H6",
    circle(9, 19.5, 1.3),
    circle(16.5, 19.5, 1.3),
  ],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  checkCircle: [circle(12, 12, 9), "M8 12.5l2.8 2.8L16.2 9.5"],
  chevronDown: ["M6 9.5l6 6 6-6"],
  chevronLeft: ["M15 5l-7 7 7 7"],
  chevronRight: ["M9 5l7 7-7 7"],
  clipboard: [
    "M9 4.5H6.5a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V5.5a1 1 0 0 0-1-1H15",
    "M9 3.5h6v3H9z",
  ],
  clock: [circle(12, 12, 9), "M12 7v5l3.5 2"],
  close: ["M6 6l12 12", "M18 6 6 18"],
  coins: [circle(9, 9, 6), "M14.6 9.4a6 6 0 1 1-5.2 9.1"],
  copy: [
    "M9 8h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z",
    "M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3",
  ],
  cpu: [
    "M7 7h10v10H7z",
    "M10 10h4v4h-4z",
    "M9.5 3.5V7M14.5 3.5V7M9.5 17v3.5M14.5 17v3.5M3.5 9.5H7M3.5 14.5H7M17 9.5h3.5M17 14.5h3.5",
  ],
  device: [
    "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
    "M8 6h8v7H8z",
    circle(12, 17, 1.2),
  ],
  dots: [circle(6, 12, 1.1), circle(12, 12, 1.1), circle(18, 12, 1.1)],
  drop: ["M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z"],
  eye: [
    "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z",
    circle(12, 12, 3),
  ],
  eyeSlash: [
    "M4 4l16 16",
    "M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.7 3.5",
    "M6.6 7.4C3.9 9.2 2.5 12 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.6-1.2",
    "M9.9 9.9a3 3 0 0 0 4.2 4.2",
  ],
  fingerprint: [
    "M5 9.5A7.5 7.5 0 0 1 19.4 11",
    "M4.5 13.5c0 1.4.2 2.7.6 4",
    "M8 18.5a14 14 0 0 0 1.3-6 2.7 2.7 0 0 1 5.4 0c0 3-.4 5.4-1.2 7.5",
    "M17.5 14.5c0 1.5-.2 3-.5 4.5",
    "M7.5 12.5a4.5 4.5 0 0 1 9 0",
  ],
  gauge: [
    "M4.3 17.5a8.5 8.5 0 1 1 15.4 0",
    "M12 14.5l3.5-4.5",
    circle(12, 14.5, 1.2),
  ],
  gear: [gear(), circle(12, 12, 3)],
  globe: [
    circle(12, 12, 9),
    "M3 12h18",
    "M12 3c2.4 2.6 3.6 5.6 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.6-3.6-9S9.6 5.6 12 3z",
  ],
  house: ["M3.5 10.5 12 3.5l8.5 7", "M5.5 9v11h13V9", "M10 20v-6h4v6"],
  info: [circle(12, 12, 9), "M12 11v5.5", "M12 7.8v.2"],
  key: [
    circle(15, 9, 4.5),
    "M11.8 12.2 3.5 20.5",
    "M6 18l2.5 2.5",
    "M8.5 15.5 11 18",
  ],
  lightning: ["M13 3 5 13.5h6l-1 7.5 8-10.5h-6z"],
  lock: ["M5.5 10.5h13v10h-13z", "M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"],
  note: ["M5 3.5h10l4 4v13H5z", "M15 3.5v4h4", "M8.5 12.5h7", "M8.5 16h7"],
  password: [
    "M3.5 7v10",
    "M9 9.5v5",
    "M6.8 10.7l4.4 2.6",
    "M6.8 13.3l4.4-2.6",
    "M16 9.5v5",
    "M13.8 10.7l4.4 2.6",
    "M13.8 13.3l4.4-2.6",
  ],
  pencil: ["M4 20h4L19 9l-4-4L4 16z", "M13.5 6.5l4 4"],
  phone: [
    "M7.5 2.5h9a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z",
    "M11 18.5h2",
  ],
  plus: ["M12 5v14", "M5 12h14"],
  qr: [
    "M4 4h6v6H4z",
    "M14 4h6v6h-6z",
    "M4 14h6v6H4z",
    "M14 14h2.5v2.5H14z",
    "M17.5 17.5H20V20h-2.5z",
    "M14 20h.5",
    "M20 14h-.5",
  ],
  question: [
    circle(12, 12, 9),
    "M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7",
    "M12 16.8v.2",
  ],
  receive: ["M12 3.5V16", "M6.5 10.5 12 16l5.5-5.5", "M4.5 20.5h15"],
  refresh: [
    "M19.5 4.5v4.5H15",
    "M4.5 19.5V15H9",
    "M5.6 9.5A7 7 0 0 1 18.9 9",
    "M18.4 14.5A7 7 0 0 1 5.1 15",
  ],
  scan: [
    "M4 8V5a1 1 0 0 1 1-1h3",
    "M16 4h3a1 1 0 0 1 1 1v3",
    "M20 16v3a1 1 0 0 1-1 1h-3",
    "M8 20H5a1 1 0 0 1-1-1v-3",
    "M7 12h10",
  ],
  sealCheck: [
    "M12 2.8l2.3 1.7 2.8-.1.9 2.7 2.3 1.6-.9 2.7.9 2.7-2.3 1.6-.9 2.7-2.8-.1L12 21.2l-2.3-1.7-2.8.1-.9-2.7-2.3-1.6.9-2.7-.9-2.7 2.3-1.6.9-2.7 2.8.1z",
    "M8.8 12.2l2.2 2.2 4.2-4.4",
  ],
  send: ["M12 20.5V8", "M6.5 13.5 12 8l5.5 5.5", "M4.5 3.5h15"],
  share: ["M12 3v12", "M7.5 7.5 12 3l4.5 4.5", "M8 11H5.5v9.5h13V11H16"],
  shield: ["M12 3l7.5 3v5.5c0 4.6-3.2 8.4-7.5 9.5-4.3-1.1-7.5-4.9-7.5-9.5V6z"],
  shieldCheck: [
    "M12 3l7.5 3v5.5c0 4.6-3.2 8.4-7.5 9.5-4.3-1.1-7.5-4.9-7.5-9.5V6z",
    "M8.5 12l2.5 2.5 4.5-5",
  ],
  shuffle: [
    "M3.5 7h3c4.5 0 5.5 10 10 10h3",
    "M3.5 17h3c1.6 0 2.7-1.3 3.6-3",
    "M13.4 10c.9-1.7 2-3 3.6-3h2.5",
    "M17.5 4.5 20 7l-2.5 2.5",
    "M17.5 14.5 20 17l-2.5 2.5",
  ],
  signOut: [
    "M9.5 20.5h-4a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1h4",
    "M16 16.5 20.5 12 16 7.5",
    "M20.5 12H9.5",
  ],
  sliders: [
    "M4 7h9",
    "M17 7h3",
    circle(15, 7, 2),
    "M4 17h3",
    "M11 17h9",
    circle(9, 17, 2),
  ],
  swap: [
    "M4 8h16",
    "M16.5 4.5 20 8l-3.5 3.5",
    "M20 16H4",
    "M7.5 12.5 4 16l3.5 3.5",
  ],
  transact: [
    "M7.5 4v16",
    "M4 7.5 7.5 4 11 7.5",
    "M16.5 20V4",
    "M13 16.5 16.5 20l3.5-3.5",
  ],
  trash: ["M4.5 6.5h15", "M9.5 6.5v-2h5v2", "M6.5 6.5l1 13.5h9l1-13.5"],
  usb: [
    "M12 3v14",
    circle(12, 19, 1.8),
    "M9.5 5.5 12 3l2.5 2.5",
    "M12 14.5 7.5 12V9.5",
    "M12 12.5l4.5-2.5V8",
    "M6.5 7.5h2v2h-2z",
    circle(16.5, 7, 1),
  ],
  user: [circle(12, 8, 4), "M4.5 20.5a7.5 7.5 0 0 1 15 0"],
  wallet: [
    "M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3",
    "M4 7.5V17a2 2 0 0 0 2 2h14V8H6.5A2.5 2.5 0 0 1 4 5.5",
    circle(16.5, 13.5, 1),
  ],
  warning: ["M12 4 21.5 20h-19z", "M12 10v4.5", "M12 17.3v.2"],
} as const;

export type BlockstreamIcon = keyof typeof BLOCKSTREAM_ICONS;
