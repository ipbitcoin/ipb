import { isValidAddress } from "@ipb/playground-backend/shared/address";
import type { HDKey } from "@scure/bip32";

import { busyScreen } from "~/composables/jade/engine";
import { BACK, TICK, jadeBtc, menuScreen } from "~/utils/jadeViews";
import type { Header, Screen } from "~/utils/jadeViews";
import { reviewPsbt } from "~/utils/psbt";
import type { PsbtReview } from "~/utils/psbt";
import { readScanned } from "~/utils/scan";
import { accountUr, decodeUr, encodeUr, isUrText, psbtUr } from "~/utils/ur";
import { accountKeyOf, addressAt, addressGroups } from "~/utils/wallet";
import type { Chain } from "~/utils/wallet";

import { DENSITY_BYTES } from "./context";
import type { JadeContext } from "./context";
import { beginTemporary, withHelp } from "./setup";

/**
 * What an unlocked Jade does with its camera and keys (qrmode.c,
 * sign_psbt.c): review and sign a PSBT, check that an address is its
 * own, and export its account key for a watch-only wallet.
 */

async function showAddressGrid(
  ctx: JadeContext,
  header: Header,
  address: string,
  initial: string
): Promise<string> {
  return await ctx.ui.show({
    buttons: [header.left?.id, header.right?.id].filter(
      (id): id is string => typeof id === "string"
    ),
    initial,
    view: { chunks: addressGroups(address), header, kind: "address" },
  });
}

async function showValue(ctx: JadeContext, title: string, value: string) {
  await ctx.ui.show({
    buttons: ["back"],
    view: { header: { left: BACK, right: null, title }, kind: "value", value },
  });
}

/**
 * Each output Jade can't prove is its own change, then the fee. The
 * fee screen's tick is the only "yes"; X anywhere declines.
 */
export async function reviewTransaction(
  ctx: JadeContext,
  review: PsbtReview
): Promise<boolean> {
  const hidden = (output: PsbtReview["outputs"][number]) =>
    output.path?.chain === 1;
  let shown = review.outputs.filter((output) => !hidden(output));
  if (shown.length === 0) {
    shown = review.outputs;
  }
  let index = 0;
  while (index < shown.length) {
    const output = shown[index];
    if (!output) {
      break;
    }
    const verified = output.path !== null;
    const id = await ctx.ui.show({
      buttons: ["reject", "next", "to", "amount"],
      initial: "next",
      view: {
        amount: jadeBtc(output.value),
        kind: "output",
        title: `Output ${index + 1}/${shown.length}`,
        to: output.address,
        verified,
        warning: "",
      },
    });
    if (id === "reject") {
      return false;
    }
    if (id === "to") {
      await showAddressGrid(
        ctx,
        { left: BACK, right: null, title: "To Address" },
        output.address,
        "back"
      );
    } else if (id === "amount") {
      await showValue(ctx, "Amount", `${jadeBtc(output.value)}\nBTC`);
    } else {
      index += 1;
    }
  }
  // As sign_utils.c: inputs Jade can't check make the fee a floor, and a
  // fee as big as what is sent is worth a second look.
  const spend = review.outputs
    .filter((output) => !hidden(output))
    .reduce((total, output) => total + output.value, 0);
  const warning = [
    review.foreignInputs ? "Fee not final" : "",
    review.fee > 0 && review.fee >= spend ? "Fee above spend" : "",
  ]
    .filter(Boolean)
    .join(", ");
  const fee = `${jadeBtc(review.fee)}${review.foreignInputs ? "+" : ""}`;
  for (;;) {
    const id = await ctx.ui.show({
      buttons: ["reject", "tick", "fee"],
      initial: "reject",
      view: { fee, kind: "fee", warning },
    });
    if (id === "fee") {
      await showValue(ctx, "Fee Amount", `${fee}\nBTC`);
      continue;
    }
    return id === "tick";
  }
}

/** A PSBT from the camera: review, sign, show the signed one as a QR. */
async function signScanned(ctx: JadeContext, psbt: Uint8Array) {
  const session = ctx.jade.session.value;
  if (!session) {
    return;
  }
  const review = reviewPsbt(psbt, session.account, session.fingerprint);
  if (review === "invalid") {
    await ctx.ui.message(["Unsupported QR/PSBT format"]);
    return;
  }
  if (review === "missing-amount") {
    await ctx.ui.message(["Input utxo missing"]);
    return;
  }
  if (review === "nothing-to-sign") {
    await ctx.ui.message(["There are no relevant", "inputs to be signed"]);
    return;
  }
  // Declining is silent: straight back to the dashboard.
  if (!(await reviewTransaction(ctx, review))) {
    return;
  }
  ctx.ui.display(busyScreen("Processing..."));
  await ctx.ui.wait(300);
  const signed = ctx.jade.signWithSession(psbt);
  if (!signed) {
    await ctx.ui.message(["Failed to generate signature"]);
    return;
  }
  const ur = psbtUr(signed);
  await ctx.showQr({
    exit: TICK,
    helpUrl: "blkstrm.com/psbt",
    label: "PSBT",
    lines: ["Scan with", "wallet", "app"],
    parts: encodeUr(ur, DENSITY_BYTES[ctx.settings().qrDensity]),
    regenerate: (bytes) => encodeUr(ur, bytes),
  });
}

const WINDOW = 500;

/**
 * Derives one window of 500 addresses, 20 at a time, while the search
 * screen shows progress: the index that matches, or the button pressed
 * ("back", "skip", "edit"), or "window" at its end.
 */
async function searchWindow(
  ctx: JadeContext,
  address: string,
  from: { keys: HDKey; chain: Chain; root: string; start: number }
): Promise<number | string> {
  let index = from.start;
  let stopped = false;
  const screen = (): Screen => ({
    buttons: ["back", "skip", "edit"],
    initial: "edit",
    view: {
      index,
      kind: "search",
      progress: (index - from.start) / WINDOW,
      root: from.root,
    },
  });
  const search = async (): Promise<number | "window"> => {
    while (index < from.start + WINDOW) {
      for (
        let batch = 0;
        batch < 20 && index < from.start + WINDOW;
        batch += 1
      ) {
        if (addressAt(from.keys, from.chain, index) === address) {
          return index;
        }
        index += 1;
      }
      if (stopped) {
        return "window";
      }
      ctx.ui.refresh(screen().view);
      await ctx.ui.wait(16);
    }
    return "window";
  };
  try {
    return await Promise.race([ctx.ui.show(screen()), search()]);
  } finally {
    stopped = true;
  }
}

/**
 * Checks that a scanned address is the wallet's own, by deriving its
 * addresses 500 at a time until one matches.
 */
async function verifyAddress(ctx: JadeContext, address: string) {
  const session = ctx.jade.session.value;
  if (!session) {
    return;
  }
  const answer = await showAddressGrid(
    ctx,
    { left: BACK, right: TICK, title: "Verify Address" },
    address,
    "tick"
  );
  if (answer !== "tick") {
    return;
  }
  let account = 0;
  let chain: Chain = 0;
  let start = 0;
  for (;;) {
    const root = `m/84'/0'/${account}'/${chain}`;
    const outcome = await searchWindow(ctx, address, {
      chain,
      keys: session.master.derive(`m/84'/0'/${account}'`),
      root,
      start,
    });
    if (typeof outcome === "number") {
      await ctx.ui.message(["Address verified:", `${root}/${outcome}`]);
      return;
    }
    if (outcome === "back") {
      await ctx.ui.message(["Address NOT verified!"]);
      return;
    }
    if (outcome === "edit") {
      for (;;) {
        const id = await ctx.ui.show(
          menuScreen("Search Root", [
            { id: "account", label: `Account Index: ${account}` },
            { id: "change", label: `Change: ${chain === 1 ? "Yes" : "No"}` },
          ])
        );
        if (id === "back") {
          break;
        }
        if (id === "change") {
          chain = chain === 1 ? 0 : 1;
        } else {
          const entry = await ctx.ui.digits("Account Index", {
            masked: false,
            random: false,
          });
          const value = entry === null ? account : Number(entry);
          if (value >= 65_536) {
            await ctx.ui.message(["Invalid index", "Please try again"]);
          } else {
            account = value;
          }
        }
      }
      start = 0;
      continue;
    }
    // Skip, or the end of the window: ask to look further.
    const more = await withHelp(ctx, "blkstrm.com/scanaddress", () =>
      ctx.ui.yesNo(["Failed to verify, check", "next 500 addresses?"], {
        help: true,
        title: "Verify Address",
        yes: true,
      })
    );
    if (!more) {
      await ctx.ui.message(["Address NOT verified!"]);
      return;
    }
    start += WINDOW;
  }
}

/** Home → Scan QR: what Jade does depends on what it sees. */
export async function scanQr(ctx: JadeContext): Promise<"switch" | undefined> {
  const parts = await ctx.camera("", "blkstrm.com/jadescan");
  if (!parts) {
    return;
  }
  const first = parts[0] ?? "";
  if (isUrText(first)) {
    const ur = decodeUr(parts);
    const type = ur?.type.toLowerCase() ?? "";
    if (type === "crypto-psbt") {
      const scanned = readScanned(parts);
      if (scanned?.kind === "psbt") {
        await signScanned(ctx, scanned.psbt);
      } else {
        await ctx.ui.message(["Unsupported QR/PSBT format"]);
      }
      return;
    }
    if (type === "crypto-output") {
      await ctx.ui.message([
        "Output descriptor QR",
        "Use Jade Multisig export",
      ]);
      return;
    }
    if (type === "bytes") {
      await ctx.ui.message(["Invalid QR/BYTES format"]);
      return;
    }
    await ctx.ui.message(["Unhandled UR message"]);
    return;
  }
  const scanned = readScanned(parts);
  if (scanned?.kind === "payment" && isValidAddress(scanned.request.address)) {
    await verifyAddress(ctx, scanned.request.address);
    return;
  }
  if (scanned?.kind === "seed") {
    const yes = await withHelp(ctx, "blkstrm.com/temporary", () =>
      ctx.ui.yesNo(
        ["Wallet QR identified.", "Log out and switch", "wallets?"],
        {
          help: true,
          title: "Switch Wallet",
          yes: true,
        }
      )
    );
    if (yes) {
      ctx.jade.lock();
      await beginTemporary(ctx, scanned.mnemonic, "qr");
      return "switch";
    }
    return;
  }
  // Jade reads PSBTs only as crypto-psbt URs, not base64 text.
  await ctx.ui.message(["Unhandled QR payload"]);
}

/** A companion app asks Jade to show one of its addresses. */
export async function confirmAddress(
  ctx: JadeContext,
  chain: Chain,
  index: number
): Promise<boolean> {
  const session = ctx.jade.session.value;
  if (!session) {
    return false;
  }
  const answer = await showAddressGrid(
    ctx,
    { left: BACK, right: TICK, title: "Verify Address" },
    addressAt(session.account, chain, index),
    "back"
  );
  return answer === "tick";
}

const SCRIPTS = ["Native Segwit", "Wrapped Segwit", "Legacy", "Taproot"];

/** Options → Wallet → Export Xpub: the account key for a watch-only wallet. */
export async function exportXpub(ctx: JadeContext) {
  const session = ctx.jade.session.value;
  if (!session) {
    return;
  }
  // Always low density and slow, whatever the QR settings say.
  const parts = encodeUr(
    accountUr(accountKeyOf(session.master)),
    DENSITY_BYTES.low
  );
  await ctx.showQr({
    exit: BACK,
    fixed: true,
    helpUrl: "blkstrm.com/xpub",
    label: "Xpub",
    lines: [],
    parts,
    xpub: { path: "m/84'/0'/0'", wallet: "Singlesig" },
  });
}

/** The Xpub Settings menu, behind Options on the xpub screen. */
export async function xpubSettings(ctx: JadeContext) {
  for (;;) {
    const id = await ctx.ui.show(
      menuScreen(
        "Xpub Settings",
        [
          { id: "script", label: "Script: Native Segwit" },
          { id: "wallet", label: "Wallet: Singlesig" },
          { id: "account", label: "Account Index: 0" },
        ],
        { help: true }
      )
    );
    if (id === "back") {
      return;
    }
    if (id === "help") {
      await ctx.ui.help("blkstrm.com/xpub");
      continue;
    }
    if (id === "script") {
      const pick = await ctx.ui.carousel("Script Type", SCRIPTS, 0);
      if (pick !== 0) {
        await ctx.unavailable();
      }
    } else {
      // Multisig and other accounts are beyond the playground's wallets.
      await ctx.unavailable();
    }
  }
}
