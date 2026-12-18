import { busyScreen } from "~/composables/jade/engine";
import type { JadeSource } from "~/composables/useJade";
import {
  newPinRequest,
  pinReplyMatches,
  pinRequestUr,
  readPinReply,
} from "~/utils/jade";
import type { PinRequest } from "~/utils/jade";
import { BACK, TICK } from "~/utils/jadeViews";
import { decodeUr, encodeUr, isUrText } from "~/utils/ur";

import { DENSITY_BYTES, interfaceName } from "./context";
import type { FreshWallet, JadeContext } from "./context";
import { maybePassphrase, withHelp } from "./setup";

/**
 * The PIN (auth_user.c): six digits entered twice to set it, once to
 * unlock. Jade can't open its wallet with the PIN alone: each attempt
 * is a round trip to the PIN server ("blind oracle"), through the
 * companion app over USB or Bluetooth, or carried by the user over QR.
 */

/** Jade's QR side of a PIN server round trip: false if it went wrong. */
async function pinOverQr(
  ctx: JadeContext,
  request: PinRequest
): Promise<boolean> {
  const fragment = DENSITY_BYTES[ctx.settings().qrDensity];
  await ctx.showQr({
    exit: TICK,
    helpUrl: "blkstrm.com/qrpin",
    label: "PIN",
    lines: ["Step 1/2", "Scan Jade", "QR"],
    parts: encodeUr(pinRequestUr(request), fragment),
    regenerate: (bytes) => encodeUr(pinRequestUr(request), bytes),
  });
  const parts = await ctx.camera("Scan Web QR 2/2", "blkstrm.com/qrpin");
  if (!parts) {
    return false;
  }
  const first = parts[0] ?? "";
  if (!isUrText(first)) {
    await ctx.ui.message(["Unexpected QR payload"]);
    return false;
  }
  const ur = decodeUr(parts);
  if (ur?.type !== "jade-pin") {
    await ctx.ui.message(["Unexpected QR payload type"]);
    return false;
  }
  const reply = readPinReply(ur);
  if (!reply || !pinReplyMatches(request, reply, ctx.settings().serverKey)) {
    await ctx.ui.message(["Network or server", "error"]);
    return false;
  }
  return true;
}

/**
 * Sets the PIN for the wallet in memory and only then saves it, sealed
 * with the PIN and the server's key. False if abandoned.
 */
export async function setPin(
  ctx: JadeContext,
  wallet: FreshWallet,
  source: JadeSource
): Promise<boolean> {
  const name = interfaceName(source);
  for (;;) {
    const first = await ctx.ui.digits(`Enter New PIN (${name})`);
    if (first === null) {
      return false;
    }
    const second = await ctx.ui.digits(`Confirm PIN (${name})`);
    if (second === null) {
      continue;
    }
    if (first !== second) {
      const again = await ctx.ui.continueBack([
        "Pin mismatch,",
        "please try again.",
      ]);
      if (again !== true) {
        return false;
      }
      continue;
    }
    if (
      source === "qr" &&
      !(await pinOverQr(ctx, newPinRequest(ctx.settings().serial, "set_pin")))
    ) {
      return false;
    }
    ctx.ui.display(busyScreen("Persisting PIN data..."));
    const mine = ctx.ui.token();
    await ctx.jade.setPin(wallet.mnemonic, first);
    ctx.ui.still(mine);
    ctx.jade.begin(wallet.mnemonic, wallet.passphrase, source);
    ctx.settings().connection = source;
    ctx.fresh.value = null;
    return true;
  }
}

/** One PIN entry: "wrong" leaves attempts, "wiped" was the last. */
async function unlockOnce(
  ctx: JadeContext,
  source: JadeSource
): Promise<"ok" | "back" | "wrong" | "wiped"> {
  const left = ctx.settings().attempts;
  let note = "";
  if (left === 2) {
    note = "Two attempts remaining";
  } else if (left === 1) {
    note = "Final attempt";
  }
  const pin = await ctx.ui.digits(`Unlock Jade (${interfaceName(source)})`, {
    message: note,
  });
  if (pin === null) {
    return "back";
  }
  if (
    source === "qr" &&
    !(await pinOverQr(ctx, newPinRequest(ctx.settings().serial, "get_pin")))
  ) {
    return "back";
  }
  ctx.ui.display(busyScreen("Checking..."));
  const mine = ctx.ui.token();
  const result = await ctx.jade.tryPin(pin);
  ctx.ui.still(mine);
  if (result.status === "none") {
    return "back";
  }
  if (result.status !== "ok") {
    // A wipe says nothing more: the next screen is the empty home.
    await ctx.ui.message(["Incorrect PIN!"]);
    return result.status;
  }
  const passphrase = await maybePassphrase(ctx);
  ctx.ui.display(busyScreen("Processing..."));
  await ctx.ui.wait(300);
  ctx.jade.begin(result.mnemonic, passphrase, source);
  return "ok";
}

/**
 * Unlocks a saved wallet; three wrong PINs erase it. Over USB or
 * Bluetooth the app sends the request again after a wrong PIN, as
 * Sparrow and the Blockstream App do, so Jade asks again with the
 * attempts left. In QR Mode a wrong PIN ends the unlock.
 */
export async function unlock(
  ctx: JadeContext,
  source: JadeSource
): Promise<"ok" | "back" | "wiped"> {
  for (;;) {
    const outcome = await unlockOnce(ctx, source);
    if (outcome !== "wrong") {
      return outcome;
    }
    if (source === "qr") {
      return "back";
    }
  }
}

/**
 * QR Mode: "Visit blkstrm.com/pn", then the PIN, with the PIN server
 * reached by QR codes through the companion app.
 */
export async function qrPin(
  ctx: JadeContext,
  wallet: FreshWallet | null
): Promise<boolean> {
  for (;;) {
    const id = await ctx.ui.show({
      buttons: ["back", "brightness", "continue"],
      initial: "continue",
      view: {
        footer: { id: "continue", label: "Continue" },
        kind: "qrSide",
        lines: [
          "Visit",
          "blkstrm.com/",
          wallet ? "pn to secure" : "pn to unlock",
        ],
        url: "blkstrm.com/pn",
      },
    });
    if (id === "back") {
      return false;
    }
    if (id === "brightness") {
      ctx.ui.nextQrColour();
      continue;
    }
    break;
  }
  ctx.ui.display(busyScreen("Processing..."));
  await ctx.ui.wait(300);
  return wallet
    ? await setPin(ctx, wallet, "qr")
    : (await unlock(ctx, "qr")) === "ok";
}

/** The "Ready to Pair" screen of a locked Jade, until the app asks. */
export async function readyToPair(ctx: JadeContext): Promise<void> {
  await withHelp(ctx, "blkstrm.com/jadewallets", async () => {
    const id = await ctx.ui.show({
      buttons: ["back", "help"],
      view: {
        footer: [],
        header: {
          left: BACK,
          right: { id: "help", text: "?" },
          title: "Ready to Pair",
        },
        kind: "message",
        lines: [
          "Open your wallet app.",
          "If needed, the app",
          "will prompt you to",
          "connect via USB/BLE.",
        ],
      },
    });
    return id === "help" ? "help" : false;
  });
}
