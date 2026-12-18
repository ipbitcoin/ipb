import {
  generateMnemonic,
  mnemonicToEntropy,
  validateMnemonic,
} from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";
import { encode } from "uqr";

import { busyScreen } from "~/composables/jade/engine";
import type { JadeSource } from "~/composables/useJade";
import { BACK, HELP, NEXT, messageScreen } from "~/utils/jadeViews";
import type { View } from "~/utils/jadeViews";
import { randomBelow, shuffled } from "~/utils/random";
import { readScanned, seedQrDigits } from "~/utils/scan";
import { normalizeMnemonic } from "~/utils/wallet";

import type { FreshWallet, JadeContext } from "./context";

/**
 * Setting Jade up, as its firmware does (process/mnemonic.c): a new
 * recovery phrase shown four words a page and checked word by word, or
 * one typed in on the letter keyboard, or scanned from a SeedQR.
 */

/** Asks again after the `?` help screen, until a real answer. */
export async function withHelp(
  ctx: JadeContext,
  url: string,
  ask: () => Promise<boolean | "help">
): Promise<boolean> {
  for (;;) {
    const answer = await ask();
    if (answer !== "help") {
      return answer;
    }
    await ctx.ui.help(url);
  }
}

// A new phrase: shown, then checked.

async function showPhrase(ctx: JadeContext, words: string[]): Promise<boolean> {
  const pages = words.length / 4;
  let page = 0;
  for (;;) {
    const first = page * 4;
    const rows = words
      .slice(first, first + 4)
      .map(
        (word, offset) =>
          `${String(first + offset + 1).padStart(2, " ")}:  ${word}`
      );
    const id = await ctx.ui.show({
      buttons: ["back", "next"],
      initial: "next",
      view: {
        header: { left: BACK, right: NEXT, title: "Recovery Phrase" },
        kind: "phrase",
        rows,
      },
    });
    if (id === "back") {
      if (page === 0) {
        return false;
      }
      page -= 1;
    } else if (page === pages - 1) {
      return true;
    } else {
      page += 1;
    }
  }
}

/** One word from each group of three, picked from 6 (or 8) candidates. */
async function verifyPhrase(
  ctx: JadeContext,
  words: string[]
): Promise<boolean> {
  const choices = words.length === 12 ? 6 : 8;
  for (let group = 0; group < words.length; group += 3) {
    const tested = group + randomBelow(3);
    const answer = words[tested] ?? "";
    const onScreen = new Set(words.slice(group, group + 3));
    const others = shuffled([
      ...new Set(words.filter((word) => !onScreen.has(word))),
    ]).slice(0, choices - 1);
    const candidates = shuffled([answer, ...others]);
    let index = randomBelow(candidates.length);
    const rows = [0, 1, 2].map((offset) =>
      group + offset === tested
        ? null
        : { index: group + offset + 1, word: words[group + offset] ?? "" }
    );
    const view = (): View => ({
      candidate: candidates[index] ?? "",
      kind: "confirmWord",
      rows,
      title: `Confirm word ${tested + 1}`,
    });
    const picked = await ctx.ui.show({
      buttons: [],
      nav(step) {
        index = (index + step + candidates.length) % candidates.length;
        ctx.ui.refresh(view());
      },
      select: () => candidates[index],
      view: view(),
    });
    if (picked !== answer) {
      await ctx.ui.message([
        "Incorrect. Check your",
        "recovery phrase and",
        "try again.",
      ]);
      return false;
    }
  }
  return true;
}

async function newWallet(
  ctx: JadeContext,
  count: 12 | 24
): Promise<string | null> {
  const mnemonic = generateMnemonic(wordlist, count === 24 ? 256 : 128);
  const warned = await withHelp(ctx, "blkstrm.com/phrase", () =>
    ctx.ui.continueBack(
      ["These words are your", "wallet. Keep them", "protected and offline."],
      { help: true }
    )
  );
  if (!warned) {
    return null;
  }
  const words = mnemonic.split(" ");
  for (;;) {
    if (!(await showPhrase(ctx, words))) {
      return null;
    }
    if (await verifyPhrase(ctx, words)) {
      return mnemonic;
    }
  }
}

// Typing a phrase in.

const KEY_ROWS = ["ABCDEFGHIJ", "KLMNOPQRS", "TUVWXYZ"];

function startingWith(pool: readonly string[], prefix: string): string[] {
  return pool.filter((word) => word.startsWith(prefix));
}

/** The letter keyboard: only letters that lead to a word are live. */
function letterRows(matches: string[], typed: string) {
  const active = (letter: string) =>
    matches.some((word) => word.startsWith(typed + letter.toLowerCase()));
  return KEY_ROWS.map((row, rowIndex) => [
    ...[...row].map((letter) => ({
      active: active(letter),
      id: letter,
      label: letter,
    })),
    ...(rowIndex === 2
      ? [
          { active: false, id: "enter", label: "" },
          { active: true, id: "erase", label: "|" },
        ]
      : []),
  ]);
}

/**
 * One word: letters until ten or fewer words fit, then a carousel of
 * them. Null when ⌫ is chosen with nothing typed: the previous word.
 */
async function typeWord(
  ctx: JadeContext,
  number: number,
  pool: readonly string[],
  options: { title?: string; randomStart?: boolean } = {}
): Promise<string | null> {
  let typed = "";
  for (;;) {
    const matches = startingWith(pool, typed);
    if (matches.length <= 10) {
      const values = [...matches, "|"];
      const start = options.randomStart ? randomBelow(matches.length) : 0;
      const index = await ctx.ui.carousel("Recover Wallet", values, start, {
        label: `Select word ${number}`,
      });
      const word = values[index] ?? "|";
      if (word !== "|") {
        return word;
      }
      if (!typed) {
        return null;
      }
      // Back to the keyboard, a letter shorter.
      typed = typed.slice(0, -1);
      while (typed && startingWith(pool, typed).length <= 10) {
        typed = typed.slice(0, -1);
      }
      continue;
    }
    const rows = letterRows(matches, typed);
    const buttons = rows.flat().flatMap((key) => (key.active ? [key.id] : []));
    const letters = buttons.filter((id) => id !== "erase");
    const id = await ctx.ui.show({
      buttons,
      // The firmware starts on a random letter, so the highlight gives
      // nothing away to someone watching.
      initial: letters[randomBelow(letters.length)],
      view: {
        kind: "keyboard",
        rows,
        title: options.title ?? `Insert word ${number}`,
        typed,
      },
    });
    if (id === "erase") {
      if (!typed) {
        return null;
      }
      typed = typed.slice(0, -1);
    } else {
      typed += id.toLowerCase();
    }
  }
}

/** A word by its number in the BIP39 list (1 to 2048), then confirmed. */
async function indexWord(
  ctx: JadeContext,
  number: number,
  count: number
): Promise<string | null> {
  for (;;) {
    const entry = await ctx.ui.digits(`Word ${number}/${count}`, {
      count: 4,
      enter: true,
      masked: false,
    });
    if (entry === null) {
      return null;
    }
    const value = Number(entry);
    const word = value >= 1 && value <= 2048 ? wordlist[value - 1] : undefined;
    if (!word) {
      await ctx.ui.message(["Invalid word number"]);
      continue;
    }
    const pick = await ctx.ui.carousel("Recover Wallet", [word, "|"], 0, {
      label: `Confirm word ${number}`,
    });
    if (pick === 0) {
      return word;
    }
  }
}

/** The last words that make a valid checksum after `words`. */
function lastWords(words: string[]): string[] {
  return wordlist.filter((word) =>
    validateMnemonic([...words, word].join(" "), wordlist)
  );
}

async function enterPhrase(
  ctx: JadeContext,
  count: 12 | 24,
  options: { advanced: boolean; byIndex: boolean }
): Promise<string | null> {
  const words: string[] = [];
  let finalChoice: "existing" | "calculate" | null = null;
  while (words.length < count) {
    const number = words.length + 1;
    let word: string | null;
    if (options.advanced && number === count) {
      if (!finalChoice) {
        const id = await ctx.ui.show(
          messageScreen(
            ["Enter existing word", "or display possible", "options?"],
            [
              { id: "existing", label: "Existing" },
              { id: "calculate", label: "Calculate" },
            ],
            {
              header: { left: null, right: HELP, title: "Final Word" },
              initial: "existing",
            }
          )
        );
        if (id === "help") {
          await ctx.ui.help("blkstrm.com/finalword");
          continue;
        }
        finalChoice = id === "calculate" ? "calculate" : "existing";
      }
      if (finalChoice === "calculate") {
        ctx.ui.display(busyScreen("Processing..."));
        await ctx.ui.wait(200);
        word = await typeWord(ctx, number, lastWords(words), {
          randomStart: true,
        });
      } else if (options.byIndex) {
        word = await indexWord(ctx, number, count);
      } else {
        word = await typeWord(ctx, number, wordlist);
      }
    } else if (options.byIndex) {
      word = await indexWord(ctx, number, count);
    } else {
      word = await typeWord(ctx, number, wordlist);
    }
    if (word === null) {
      if (words.length === 0) {
        return null;
      }
      words.pop();
      finalChoice = null;
      continue;
    }
    words.push(word);
  }
  const mnemonic = words.join(" ");
  if (!validateMnemonic(mnemonic, wordlist)) {
    await ctx.ui.message(["Invalid recovery phrase"]);
    return null;
  }
  return mnemonic;
}

/** The camera, until it sees a recovery phrase (SeedQR or words). */
export async function scanSeed(ctx: JadeContext): Promise<string | null> {
  for (;;) {
    const parts = await ctx.camera("", "blkstrm.com/scanwallet");
    if (!parts) {
      return null;
    }
    const scanned = readScanned(parts);
    if (scanned?.kind === "seed") {
      return scanned.mnemonic;
    }
    if (scanned?.kind === "text") {
      const words = normalizeMnemonic(scanned.text);
      if (validateMnemonic(words, wordlist)) {
        return words;
      }
    }
    await ctx.ui.message(["Invalid recovery phrase"]);
  }
}

// The BIP39 passphrase keyboard (ui/keyboard.c): four pages of ten keys.

const PASSPHRASE_PAGES = [
  ["abcdefghij", "klmnopqrst", "uvwxyz"],
  ["ABCDEFGHIJ", "KLMNOPQRST", "UVWXYZ"],
  ["1234567890", "!\"#$%&'()", "*+,-./"],
  [":;<=>?@", "[\\]^_`~", "{|}"],
];

async function enterPassphrase(ctx: JadeContext): Promise<string> {
  let text = "";
  let page = 0;
  for (;;) {
    const [first = "", second = "", third = ""] = PASSPHRASE_PAGES[page] ?? [];
    const rows = [
      [...first].map((char) => ({ active: true, id: `k${char}`, label: char })),
      [...second].map((char) => ({
        active: true,
        id: `k${char}`,
        label: char,
      })),
      [
        ...[...third].map((char) => ({
          active: true,
          id: `k${char}`,
          label: char,
        })),
        { active: true, id: "space", label: " " },
        { active: true, id: "erase", label: "|" },
        { active: true, id: "page", label: ">" },
        { active: true, id: "done", label: "S" },
      ],
    ];
    const buttons = rows.flat().map((key) => key.id);
    const id = await ctx.ui.show({
      buttons,
      initial: page === 0 ? buttons[0] : "page",
      view: {
        kind: "keyboard",
        rows,
        title: "Enter Passphrase",
        typed: text.slice(-16),
        wide: true,
      },
    });
    if (id === "page") {
      page = (page + 1) % PASSPHRASE_PAGES.length;
    } else if (id === "erase") {
      text = text.slice(0, -1);
    } else if (id === "space") {
      text = text.length < 100 ? `${text} ` : text;
    } else if (id === "done") {
      const answer = await ctx.ui.show(
        messageScreen(
          [text || "<no passphrase>"],
          [
            { id: "no", label: "No" },
            { id: "yes", label: "Yes" },
          ],
          { header: { left: null, right: null, title: "Confirm Passphrase" } }
        )
      );
      if (answer === "yes") {
        return text;
      }
    } else if (text.length < 100) {
      text += id.slice(1);
    }
  }
}

/** Asks for the passphrase when the settings say so. */
export async function maybePassphrase(ctx: JadeContext): Promise<string> {
  return ctx.settings().passphrase || ctx.askOnce.value
    ? await enterPassphrase(ctx)
    : "";
}

/**
 * A wallet held until power-off (SeedQR, Temporary Signer): it asks for
 * the passphrase too, as derive_keychain does for every wallet.
 */
export async function beginTemporary(
  ctx: JadeContext,
  mnemonic: string,
  source: JadeSource
) {
  const passphrase = await maybePassphrase(ctx);
  ctx.ui.display(busyScreen("Processing..."));
  await ctx.ui.wait(300);
  ctx.jade.begin(mnemonic, passphrase, source, true);
}

// CompactSeedQR export: drawn by hand from magnified tiles.

function seedQrModules(mnemonic: string): boolean[][] {
  const entropy = mnemonicToEntropy(mnemonic, wordlist);
  return encode([...entropy], { border: 0, ecc: "L" }).data;
}

async function verifyDrawnSeedQr(
  ctx: JadeContext,
  mnemonic: string
): Promise<boolean> {
  const parts = await ctx.camera("Scan QR to verify", "blkstrm.com/seedqr");
  const scanned = parts ? readScanned(parts) : null;
  if (scanned?.kind === "seed" && scanned.mnemonic === mnemonic) {
    await ctx.ui.message(["QR Code Verified"]);
    return true;
  }
  const retry = await withHelp(ctx, "blkstrm.com/seedqr", () =>
    ctx.ui.yesNo(
      parts
        ? ["QR code does not match", "Retry?"]
        : ["No QR code captured", "Retry?"],
      { labels: ["Skip", "Yes"], yes: true }
    )
  );
  return !retry;
}

async function offerSeedQr(ctx: JadeContext, mnemonic: string) {
  const wanted = await withHelp(ctx, "blkstrm.com/seedqr", () =>
    ctx.ui.yesNo(["Export recovery phrase", "as a CompactSeedQR?"], {
      help: true,
      yes: true,
    })
  );
  if (!wanted) {
    return;
  }
  const modules = seedQrModules(mnemonic);
  const grid = mnemonic.split(" ").length === 12 ? 3 : 5;
  const span = Math.ceil(modules.length / grid);
  const tiles = grid * grid;
  ctx.hint.value = "seedqr";
  try {
    for (;;) {
      const draw = await withHelp(ctx, "blkstrm.com/seedqr", () =>
        ctx.ui.yesNo(["Draw the", "CompactSeedQR for", "use with QR Mode."], {
          help: true,
          labels: ["Skip", "Yes"],
          yes: true,
        })
      );
      if (!draw) {
        return;
      }
      let visited = false;
      let tile = -1;
      for (;;) {
        if (tile < 0) {
          const id = await ctx.ui.show({
            buttons: visited ? ["back", "next", "footer"] : ["back", "footer"],
            initial: "footer",
            view: {
              footer: { id: "footer", label: visited ? "Done" : "Start" },
              kind: "seedQr",
              lines: visited ? ["SeedQR", "template"] : ["Draw", "SeedQR"],
              modules,
              next: visited,
              tile: null,
            },
          });
          if (id === "back" && !visited) {
            break;
          }
          if (id === "back") {
            tile = tiles - 1;
          } else if (id === "next" || !visited) {
            tile = 0;
            visited = true;
          } else {
            // Done: the drawing is on the desk, and the camera checks it.
            ctx.paper.value = {
              digits: seedQrDigits(mnemonic),
              mnemonic,
              modules,
            };
            if (await verifyDrawnSeedQr(ctx, mnemonic)) {
              return;
            }
          }
          continue;
        }
        const row = Math.floor(tile / grid);
        const column = tile % grid;
        const id = await ctx.ui.show({
          buttons: ["back", "next"],
          initial: "next",
          view: {
            footer: null,
            kind: "seedQr",
            lines: ["Draw", "SeedQR", "template"],
            modules: modules
              .slice(row * span, row * span + span)
              .map((line) => line.slice(column * span, column * span + span)),
            next: true,
            tile: `Grid: ${String.fromCodePoint(65 + row)}${column + 1}`,
          },
        });
        tile += id === "next" ? 1 : -1;
        if (tile >= tiles) {
          tile = -1;
        }
      }
    }
  } finally {
    ctx.hint.value = null;
  }
}

// The setup menus.

async function restoreSteps(
  ctx: JadeContext,
  advanced: boolean,
  temporary: boolean
): Promise<{ mnemonic: string; scanned: boolean } | null> {
  for (;;) {
    const id = await ctx.ui.menu(
      "Restore Wallet",
      [
        { id: "12", label: "12 Words" },
        { id: "24", label: "24 Words" },
        { id: "scan", label: "Scan QR" },
      ],
      { initial: temporary ? "scan" : "12" }
    );
    if (id === "back") {
      return null;
    }
    if (id === "scan") {
      const mnemonic = await scanSeed(ctx);
      if (mnemonic) {
        return { mnemonic, scanned: true };
      }
      continue;
    }
    let byIndex = false;
    if (advanced) {
      const method = await ctx.ui.menu(
        "Entry Method",
        [
          { id: "word", label: "Word" },
          { id: "index", label: "Index Number" },
        ],
        { initial: "word" }
      );
      if (method === "back") {
        continue;
      }
      byIndex = method === "index";
    }
    const mnemonic = await enterPhrase(ctx, id === "24" ? 24 : 12, {
      advanced,
      byIndex,
    });
    if (mnemonic) {
      return { mnemonic, scanned: false };
    }
  }
}

async function restoreMenu(
  ctx: JadeContext,
  advanced: boolean,
  temporary: boolean
): Promise<{ mnemonic: string; scanned: boolean } | null> {
  // From the Restore Wallet menu on, the desk warns about real seeds.
  ctx.hint.value = "restore";
  try {
    return await restoreSteps(ctx, advanced, temporary);
  } finally {
    ctx.hint.value = null;
  }
}

async function setupMethod(
  ctx: JadeContext,
  advanced: boolean
): Promise<FreshWallet | "back"> {
  for (;;) {
    const id = await ctx.ui.menu(
      advanced ? "Advanced Setup" : "Setup Method",
      [
        { id: "create", label: "Create New Wallet" },
        { id: "restore", label: "Restore Wallet" },
      ],
      { initial: "create" }
    );
    if (id === "back") {
      return "back";
    }
    let mnemonic: string | null = null;
    let scanned = false;
    if (id === "create") {
      let count: 12 | 24 = 12;
      if (advanced) {
        const length = await ctx.ui.menu(
          "Recovery Phrase",
          [
            { id: "12", label: "12 Words" },
            { id: "24", label: "24 Words" },
          ],
          { initial: "12" }
        );
        if (length === "back") {
          continue;
        }
        count = length === "24" ? 24 : 12;
      }
      mnemonic = await newWallet(ctx, count);
    } else {
      const restored = await restoreMenu(ctx, advanced, false);
      mnemonic = restored?.mnemonic ?? null;
      scanned = restored?.scanned ?? false;
    }
    if (!mnemonic) {
      continue;
    }
    const passphrase = await maybePassphrase(ctx);
    if (advanced && !scanned) {
      await offerSeedQr(ctx, mnemonic);
    }
    ctx.ui.display(busyScreen("Processing..."));
    await ctx.ui.wait(400);
    return { connection: null, mnemonic, passphrase };
  }
}

/** "Set Up Jade": a wallet in memory, or null if the user backed out. */
export async function setUpJade(ctx: JadeContext): Promise<FreshWallet | null> {
  const begin = await withHelp(ctx, "blkstrm.com/jade", () =>
    ctx.ui.continueBack(
      ["For setup instructions", "visit blockstream.com/", "jade"],
      { help: true }
    )
  );
  if (!begin) {
    return null;
  }
  for (;;) {
    const type = await ctx.ui.menu(
      "Setup Type",
      [
        { id: "begin", label: "Begin Setup" },
        { id: "advanced", label: "Advanced Setup" },
      ],
      { initial: "begin" }
    );
    if (type === "back") {
      return null;
    }
    const advanced = type === "advanced";
    if (advanced) {
      const proceed = await withHelp(ctx, "blkstrm.com/advanced", () =>
        ctx.ui.continueBack(
          ["Technical features", "will be presented.", "Proceed with caution."],
          { help: true, title: "Advanced Setup" }
        )
      );
      if (!proceed) {
        continue;
      }
    }
    const wallet = await setupMethod(ctx, advanced);
    if (wallet !== "back") {
      return wallet;
    }
  }
}

/** Options → Temporary Signer: a phrase used this session only. */
export async function temporaryRestore(
  ctx: JadeContext
): Promise<string | null> {
  const restored = await restoreMenu(ctx, true, true);
  return restored?.mnemonic ?? null;
}
