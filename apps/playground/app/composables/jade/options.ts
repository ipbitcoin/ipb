import type { JadeSource } from "~/composables/useJade";
import type { Choice } from "~/utils/jadeViews";
import { randomBelow } from "~/utils/random";

import { FIRMWARE_VERSION } from "./context";
import type { JadeContext } from "./context";
import { exportXpub } from "./scan";
import { beginTemporary, temporaryRestore, withHelp } from "./setup";

/**
 * The Options menus (process/dashboard.c, handle_settings), one tree per
 * state. What the playground can't simulate stays in the menu and says
 * so when chosen.
 */

const THEMES = [
  "Jade Green",
  "Bitcoin Orange",
  "Liquid Blue",
  "Cypherpunk Black",
  "Open-Source Opal",
];

const BRIGHTNESS = ["Min(1)", "Low(2)", "Medium(3)", "High(4)", "Max(5)"];

/** Minutes, with 0 for Disabled. */
const IDLE = [1, 2, 3, 5, 10, 15, 20, 30, 60, 0];

const FREQUENCIES = ["Disabled", "Next Login Only", "Always Ask"];

/** Loops a menu until `=`; `run` handles each item, and may answer "exit". */
async function loopMenu(
  ctx: JadeContext,
  title: string,
  items: () => Choice[],
  run: (id: string) => Promise<unknown>,
  helpUrl?: string
) {
  for (;;) {
    const id = await ctx.ui.menu(title, items(), { help: Boolean(helpUrl) });
    if (id === "back") {
      return;
    }
    if (id === "help" && helpUrl) {
      await ctx.ui.help(helpUrl);
      continue;
    }
    if ((await run(id)) === "exit") {
      return;
    }
  }
}

async function display(ctx: JadeContext) {
  await loopMenu(
    ctx,
    "Display",
    () => [
      { id: "brightness", label: "Display Brightness" },
      { id: "flip", label: "Flip Orientation" },
      { id: "theme", label: "Theme" },
    ],
    async (id) => {
      const settings = ctx.settings();
      if (id === "brightness") {
        const before = settings.brightness;
        const pick = await ctx.ui.carousel(
          "Brightness",
          BRIGHTNESS,
          before - 1,
          {
            onChange: (index) => {
              settings.brightness = index + 1;
            },
            wrap: false,
          }
        );
        settings.brightness = pick + 1;
      } else if (id === "flip") {
        settings.flipped = !settings.flipped;
      } else {
        const pick = await ctx.ui.carousel("Theme", THEMES, settings.theme, {
          onChange: (index) => {
            settings.theme = index;
          },
        });
        settings.theme = pick;
      }
    }
  );
}

async function bluetooth(ctx: JadeContext) {
  await loopMenu(
    ctx,
    "Bluetooth",
    () => [
      {
        id: "status",
        label: `Status: ${ctx.settings().bluetooth ? "Enabled" : "Disabled"}`,
      },
      { id: "reset", label: "Reset Pairings" },
    ],
    async (id) => {
      if (id === "status") {
        const values = ["Enabled", "Disabled"];
        const pick = await ctx.ui.carousel(
          "Bluetooth Status",
          values,
          ctx.settings().bluetooth ? 0 : 1
        );
        ctx.settings().bluetooth = pick === 0;
        if (pick === 1 && ctx.jade.link.value?.transport === "bluetooth") {
          ctx.jade.disconnect();
        }
        return;
      }
      const yes = await ctx.ui.yesNo(
        ["Delete Bluetooth", "pairings for all", "bonded devices?"],
        { title: ctx.name() }
      );
      if (yes === true) {
        if (ctx.jade.link.value?.transport === "bluetooth") {
          ctx.jade.disconnect();
        }
        await ctx.ui.message(["Bluetooth pairings", "deleted"]);
      }
    },
    "blkstrm.com/bluetooth"
  );
}

async function settingsMenu(ctx: JadeContext) {
  const locked = ctx.jade.initialised.value && !ctx.jade.session.value;
  await loopMenu(
    ctx,
    "Settings",
    () => [
      { id: "display", label: "Display" },
      { id: "idle", label: "Idle Timeout" },
      locked
        ? { id: "pin", label: "Change PIN" }
        : { id: "bluetooth", label: "Bluetooth" },
    ],
    async (id) => {
      if (id === "display") {
        await display(ctx);
      } else if (id === "bluetooth") {
        await bluetooth(ctx);
      } else if (id === "idle") {
        const labels = IDLE.map((minutes) => {
          if (minutes === 0) {
            return "Disabled";
          }
          return minutes === 1 ? "1 minute" : `${minutes} minutes`;
        });
        const start = Math.max(0, IDLE.indexOf(ctx.settings().idleTimeout));
        const pick = await ctx.ui.carousel("Idle Timeout", labels, start);
        ctx.settings().idleTimeout = IDLE[pick] ?? 10;
      } else {
        await ctx.unavailable();
      }
    }
  );
}

async function factoryReset(ctx: JadeContext): Promise<"exit" | undefined> {
  const yes = await withHelp(ctx, "blkstrm.com/reset", () =>
    ctx.ui.yesNo(
      [
        "Reset Jade and erase all",
        "PIN and wallet data?",
        "This cannot be undone!",
      ],
      { help: true, title: "Factory Reset" }
    )
  );
  if (!yes) {
    return;
  }
  const code = String(randomBelow(1_000_000)).padStart(6, "0");
  const entered = await ctx.ui.digits("Reset Jade", {
    masked: false,
    message: `Confirm reset: ${code}`,
  });
  if (entered !== code) {
    if (entered !== null) {
      await ctx.ui.message(["Confirmation number", "incorrect!"]);
    }
    return;
  }
  ctx.jade.wipe();
  ctx.fresh.value = null;
  ctx.settings().bluetooth = false;
  ctx.jade.disconnect();
  return "exit";
}

async function showValue(ctx: JadeContext, title: string, value: string) {
  await ctx.ui.show({
    buttons: ["back"],
    view: {
      header: {
        left: { glyph: { char: "=", set: "s16" }, id: "back" },
        right: null,
        title,
      },
      kind: "value",
      value,
    },
  });
}

function macAddress(serial: string): string {
  const tail = serial.match(/.{2}/g) ?? [];
  return ["24", "0A", "C4", ...tail].join(":");
}

async function info(ctx: JadeContext) {
  await loopMenu(
    ctx,
    "Info",
    () => [
      { id: "firmware", label: `Firmware: ${FIRMWARE_VERSION}` },
      { id: "device", label: "Device Info" },
      { id: "legal", label: "Legal" },
    ],
    async (id) => {
      if (id === "firmware") {
        await showValue(ctx, "Firmware Version", FIRMWARE_VERSION);
      } else if (id === "device") {
        await loopMenu(
          ctx,
          "Device Info",
          () => [
            { id: "mac", label: "MAC Address" },
            { id: "battery", label: "Battery Volts" },
            { id: "storage", label: "Storage" },
          ],
          async (item) => {
            if (item === "mac") {
              await showValue(
                ctx,
                "MAC Address",
                macAddress(ctx.settings().serial)
              );
            } else if (item === "battery") {
              await showValue(ctx, "Battery Volts", "3987mv");
            } else {
              await ctx.unavailable();
            }
          }
        );
      } else {
        await ctx.unavailable();
      }
    }
  );
}

async function device(ctx: JadeContext): Promise<"exit" | undefined> {
  let exit = false;
  await loopMenu(
    ctx,
    "Device",
    () => [
      { id: "settings", label: "Settings" },
      { id: "reset", label: "Factory Reset" },
      { id: "info", label: "Info" },
    ],
    async (id) => {
      if (id === "settings") {
        await settingsMenu(ctx);
      } else if (id === "reset") {
        if ((await factoryReset(ctx)) === "exit") {
          exit = true;
          return "exit";
        }
      } else {
        await info(ctx);
      }
    }
  );
  return exit ? "exit" : undefined;
}

async function passphrase(ctx: JadeContext) {
  await loopMenu(
    ctx,
    "BIP39 Passphrase",
    () => {
      let frequency = 0;
      if (ctx.settings().passphrase) {
        frequency = 2;
      } else if (ctx.askOnce.value) {
        frequency = 1;
      }
      return [
        { id: "frequency", label: `Frequency: ${FREQUENCIES[frequency]}` },
        { id: "method", label: "Method: Manual" },
      ];
    },
    async (id) => {
      if (id === "frequency") {
        let start = 0;
        if (ctx.settings().passphrase) {
          start = 2;
        } else if (ctx.askOnce.value) {
          start = 1;
        }
        const pick = await ctx.ui.carousel("Frequency", FREQUENCIES, start);
        ctx.settings().passphrase = pick === 2;
        ctx.askOnce.value = pick === 1;
      } else {
        const pick = await ctx.ui.carousel("Method", ["Manual", "WordList"], 0);
        if (pick === 1) {
          await ctx.unavailable();
        }
      }
    },
    "blkstrm.com/passphrase"
  );
}

/** Options → Temporary Signer: no PIN, nothing saved, gone at power-off. */
async function temporarySigner(ctx: JadeContext): Promise<"exit" | undefined> {
  const go = await withHelp(ctx, "blkstrm.com/temporary", () =>
    ctx.ui.continueBack(
      ["Do you want to", "temporarily log in with", "a recovery phrase?"],
      { help: true }
    )
  );
  if (!go) {
    return;
  }
  const mnemonic = await temporaryRestore(ctx);
  if (!mnemonic) {
    return;
  }
  const choice = await ctx.ui.menu(
    "Select Connection",
    [
      { id: "qr", label: "QR" },
      { id: "usb", label: "USB" },
      { id: "bluetooth", label: "Bluetooth" },
    ],
    { back: false }
  );
  let source: JadeSource = "qr";
  if (choice === "usb" || choice === "bluetooth") {
    source = choice;
  }
  if (source === "bluetooth") {
    ctx.settings().bluetooth = true;
  }
  await beginTemporary(ctx, mnemonic, source);
  return "exit";
}

/** Options for the home screen's state. "exit" when the state changed. */
export async function options(ctx: JadeContext): Promise<"exit" | undefined> {
  const { initialised, session } = ctx.jade;
  let exit = false;
  const done = () => {
    exit = true;
    return "exit" as const;
  };
  if (session.value) {
    await loopMenu(
      ctx,
      "Options",
      () => [
        { id: "wallet", label: "Wallet" },
        { id: "device", label: "Device" },
        { id: "usb", label: "USB Storage" },
        { id: "auth", label: "Authentication" },
      ],
      async (id) => {
        if (id === "wallet") {
          await loopMenu(
            ctx,
            "Wallet",
            () => [
              { id: "xpub", label: "Export Xpub" },
              { id: "registered", label: "Registered Wallets" },
              { id: "bip85", label: "BIP85" },
            ],
            async (item) => {
              if (item === "xpub") {
                await exportXpub(ctx);
              } else if (item === "registered") {
                await ctx.ui.message(["No additional wallets", "registered"]);
              } else {
                await ctx.unavailable();
              }
            }
          );
        } else if (id === "device") {
          if ((await device(ctx)) === "exit") {
            return done();
          }
        } else if (id === "auth") {
          await loopMenu(
            ctx,
            "Authentication",
            () => [
              { id: "duress", label: "Duress PIN" },
              { id: "otp", label: "OTP" },
              ...(session.value?.temporary
                ? []
                : [{ id: "change", label: "Change PIN (QR)" }]),
            ],
            () => ctx.unavailable()
          );
        } else {
          await ctx.unavailable();
        }
      }
    );
    return exit ? "exit" : undefined;
  }
  if (initialised.value) {
    await loopMenu(
      ctx,
      "Options",
      () => [
        { id: "passphrase", label: "BIP39 Passphrase" },
        { id: "device", label: "Device" },
        { id: "temporary", label: "Temporary Signer" },
      ],
      async (id) => {
        if (id === "passphrase") {
          await passphrase(ctx);
        } else if (id === "device") {
          if ((await device(ctx)) === "exit") {
            return done();
          }
        } else if ((await temporarySigner(ctx)) === "exit") {
          return done();
        }
      }
    );
    return exit ? "exit" : undefined;
  }
  await loopMenu(
    ctx,
    "Options",
    () => [
      { id: "temporary", label: "Temporary Signer" },
      { id: "usb", label: "USB Storage" },
      { id: "passphrase", label: "BIP39 Passphrase" },
      { id: "settings", label: "Settings" },
    ],
    async (id) => {
      if (id === "temporary") {
        if ((await temporarySigner(ctx)) === "exit") {
          return done();
        }
      } else if (id === "passphrase") {
        await passphrase(ctx);
      } else if (id === "settings") {
        await settingsMenu(ctx);
      } else {
        await ctx.unavailable();
      }
    }
  );
  return exit ? "exit" : undefined;
}

/** Home → Session: log out, or sleep (power off). */
export async function sessionMenu(
  ctx: JadeContext
): Promise<"logout" | "sleep" | null> {
  const id = await ctx.ui.menu("Session", [
    { id: "logout", label: "Log Out" },
    { id: "sleep", label: "Sleep" },
  ]);
  return id === "logout" || id === "sleep" ? id : null;
}
