import type { JadeGlyphSet } from "./jadeGlyphs";

/**
 * What the Jade Plus screen can show, as the firmware builds it: one
 * full-screen "activity" at a time, 320×170, black, with square buttons
 * whose fill turns the highlight colour when selected. Screens are data;
 * components/jade/Screen.vue draws them.
 */

export interface Glyph {
  set: JadeGlyphSet;
  char: string;
}

/** A title-bar button: a symbol glyph, or a letter in the title font. */
export interface HeaderButton {
  id: string;
  glyph?: Glyph;
  /** "?" for help, "X" to reject. */
  text?: string;
}

export interface Header {
  left: HeaderButton | null;
  title: string;
  right: HeaderButton | null;
}

export interface Choice {
  id: string;
  label: string;
}

export interface DigitCell {
  state: "empty" | "selected" | "set";
  /** A digit, "⌫" (erase), "✓" (enter), or "*" once set. */
  value: string;
}

export interface HomeTile {
  /** A glyph of the 24×24 symbol font. */
  icon: string;
  label: string;
}

export type View =
  | { kind: "off" }
  | { kind: "splash" }
  | {
      kind: "home";
      tiles: [HomeTile, HomeTile];
      light: "grey" | "lightgrey" | "highlight" | "clock";
      status: string;
      footer: string;
      name: string;
    }
  | { kind: "menu"; header: Header; items: Choice[] }
  | {
      kind: "message";
      header: Header | null;
      lines: string[];
      footer: Choice[];
    }
  | {
      kind: "carousel";
      title: string;
      label: string;
      value: string;
      big?: boolean;
    }
  | { kind: "digits"; title: string; message: string; cells: DigitCell[] }
  | { kind: "phrase"; header: Header; rows: string[] }
  | {
      kind: "confirmWord";
      title: string;
      /** The group of three: null marks the word being asked. */
      rows: ({ index: number; word: string } | null)[];
      candidate: string;
    }
  | {
      kind: "keyboard";
      title: string;
      typed: string;
      rows: { id: string; label: string; active: boolean }[][];
      /** Letters in the title font; the passphrase keyboard uses symbols too. */
      wide?: boolean;
    }
  | {
      kind: "qr";
      /** The tick (done) or back arrow, top left; brightness, top right. */
      exit: HeaderButton;
      lines: string[];
      options: boolean;
      parts: string[];
      /** Milliseconds per frame. */
      interval: number;
      /** What it is, for apps that "see" it: "PSBT", "Xpub", "PIN". */
      label: string;
      /** Xpub export: wallet type and path instead of lines. */
      xpub?: { wallet: string; path: string };
    }
  | {
      kind: "qrSide";
      /** A help screen ("Learn more:") or the QR PIN intro (Continue). */
      lines: string[];
      url: string;
      footer: Choice | null;
    }
  | { kind: "camera"; label: string; progress: number; help: boolean }
  | {
      kind: "output";
      title: string;
      to: string;
      amount: string;
      verified: boolean;
      warning: string;
    }
  | { kind: "fee"; fee: string; warning: string }
  | { kind: "address"; header: Header; chunks: string[] }
  | { kind: "value"; header: Header; value: string }
  | {
      kind: "search";
      progress: number;
      index: number;
      root: string;
    }
  | {
      kind: "seedQr";
      /** The whole code, or one magnified tile of it. */
      modules: boolean[][];
      tile: string | null;
      lines: string[];
      footer: Choice | null;
      next: boolean;
    };

/** A screen on show: what to draw, and how the buttons drive it. */
export interface Screen {
  view: View;
  /** Selectable buttons, in reading order (top to bottom, left to right). */
  buttons: string[];
  /** Highlighted first; otherwise the first button, as the firmware does. */
  initial?: string;
  /** Carousels and digit entry take left/right themselves. */
  nav?: (step: 1 | -1) => void;
  /** And select: an answer ends the screen, undefined keeps it up. */
  select?: () => string | undefined;
}

export const BACK: HeaderButton = {
  glyph: { char: "=", set: "s16" },
  id: "back",
};
export const NEXT: HeaderButton = {
  glyph: { char: ">", set: "s16" },
  id: "next",
};
export const TICK: HeaderButton = {
  glyph: { char: "S", set: "tick" },
  id: "tick",
};
export const HELP: HeaderButton = { id: "help", text: "?" };
export const REJECT: HeaderButton = { id: "reject", text: "X" };
export const BRIGHTNESS: HeaderButton = {
  glyph: { char: "P", set: "s16" },
  id: "brightness",
};

function headerButtons(header: Header | null): string[] {
  return [header?.left?.id, header?.right?.id].filter(
    (id): id is string => typeof id === "string"
  );
}

/** `make_menu_activity`: a title bar and up to four rows. */
export function menuScreen(
  title: string,
  items: Choice[],
  options: { back?: boolean; help?: boolean; initial?: string } = {}
): Screen {
  const header: Header = {
    left: options.back === false ? null : BACK,
    right: options.help ? HELP : null,
    title,
  };
  return {
    buttons: [...headerButtons(header), ...items.map((item) => item.id)],
    initial: options.initial,
    view: { header, items, kind: "menu" },
  };
}

/** A message with footer buttons, and maybe a title bar. */
export function messageScreen(
  lines: string[],
  footer: Choice[],
  options: { header?: Header | null; initial?: string } = {}
): Screen {
  const header = options.header ?? null;
  return {
    buttons: [...headerButtons(header), ...footer.map((item) => item.id)],
    initial: options.initial,
    view: { footer, header, kind: "message", lines },
  };
}

/** Splits an address into the four-character cells Jade Plus shows. */
export function addressChunks(address: string): string[] {
  return address.match(/.{1,4}/g) ?? [];
}

/** Sats as Jade shows them: eight decimals, no grouping. */
export function jadeBtc(sats: number): string {
  return (sats / 1e8).toFixed(8);
}
