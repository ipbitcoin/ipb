import {
  DENSITY_BYTES,
  FIRMWARE_VERSION,
  FRAME_MS,
} from "~/composables/jade/context";
import type { FreshWallet, JadeContext } from "~/composables/jade/context";
import {
  InterruptedError,
  busyScreen,
  createEngine,
} from "~/composables/jade/engine";
import { options, sessionMenu } from "~/composables/jade/options";
import { qrPin, readyToPair, setPin, unlock } from "~/composables/jade/pin";
import {
  confirmAddress,
  reviewTransaction,
  scanQr,
  xpubSettings,
} from "~/composables/jade/scan";
import { beginTemporary, scanSeed, setUpJade } from "~/composables/jade/setup";
import type { JadeLevel } from "~/composables/usePlaygroundStore";
import { JADE_GREEN } from "~/utils/jade";
import { BACK, HELP, TICK, messageScreen } from "~/utils/jadeViews";
import type { HomeTile, Screen, View } from "~/utils/jadeViews";

import type { HostTask } from "./useJade";
import { JADE_ERRORS } from "./useJade";

/**
 * The Jade Plus firmware, as far as the playground runs it: the
 * dashboard (process/dashboard.c) and the flows behind each tile, the
 * requests of a connected app, Bluetooth pairing, power and the camera.
 * The device's state is in useJade; this is what its screen does.
 */

/** Highlight colours of the five themes (gui.c). */
const THEMES = [JADE_GREEN, "#d67d00", "#18189c", "#101410", "#949694"];

const LEVELS: JadeLevel[] = ["low", "medium", "high"];
const LEVEL_NAMES = ["Low", "Medium", "High"];

type HomeState = "uninit" | "locked" | "active";

const TILES: Record<HomeState, (HomeTile & { id: string })[]> = {
  active: [
    { icon: "4", id: "session", label: "Session" },
    { icon: "2", id: "scan", label: "Scan QR" },
    { icon: "3", id: "options", label: "Options" },
  ],
  locked: [
    { icon: "5", id: "ready", label: "Ready" },
    { icon: "2", id: "qrmode", label: "QR Mode" },
    { icon: "3", id: "options", label: "Options" },
  ],
  uninit: [
    { icon: "1", id: "setup", label: "Set Up Jade" },
    { icon: "2", id: "seedqr", label: "Scan SeedQR" },
    { icon: "3", id: "options", label: "Options" },
  ],
};

function create() {
  const store = usePlaygroundStore();
  const jade = useJade();
  const settings = () => store.value.jade;
  const ui = createEngine({ flipped: () => settings().flipped });
  const aim = useQrAim("jade");
  const cameraOn = ref(false);
  const fresh = ref<FreshWallet | null>(null);
  const askOnce = ref(false);
  const hint = ref<JadeContext["hint"]["value"]>(null);
  const paper = ref<JadeContext["paper"]["value"]>(null);
  const dimmed = ref(false);
  /** Jade's camera looks through this computer's camera, not at the board. */
  const realCamera = ref(false);
  /** Frames from this computer's own camera, when it is used instead. */
  let feed: ((parts: string[]) => void) | null = null;
  let homeIndex = 0;
  let homeFor: HomeState | null = null;

  const name = () => `Jade ${settings().serial}`;

  async function camera(
    label: string,
    helpUrl?: string
  ): Promise<string[] | null> {
    for (;;) {
      cameraOn.value = true;
      let deliver: (parts: string[]) => void = () => {};
      // oxlint-disable-next-line promise/avoid-new -- frames come from the aimed QR or the real camera.
      const seen = new Promise<string[]>((resolve) => {
        deliver = resolve;
      });
      feed = deliver;
      const screen = (text: string): Screen => ({
        buttons: helpUrl ? ["back", "help"] : ["back"],
        view: {
          help: Boolean(helpUrl),
          kind: "camera",
          label: text,
          progress: 0,
        },
      });
      const shown = ui.show(screen("Initializing..."));
      const timer = setTimeout(() => ui.refresh(screen(label).view), 500);
      // Pointing the camera is choosing what it sees: it reads at once.
      const stop = watch(
        [() => aim.aimed.value?.id, realCamera],
        async ([id, real]) => {
          if (!id || real) {
            aim.stop();
            return;
          }
          const parts = await aim.read();
          if (parts) {
            deliver(parts);
          }
        },
        { immediate: true }
      );
      try {
        const result = await Promise.race([shown, seen]);
        if (Array.isArray(result)) {
          return result;
        }
        if (result === "help" && helpUrl) {
          await ui.help(helpUrl);
          continue;
        }
        return null;
      } finally {
        clearTimeout(timer);
        stop();
        aim.stop();
        cameraOn.value = false;
        feed = null;
      }
    }
  }

  /** QR Settings, behind Options on a QR screen. True if anything changed. */
  async function qrSettings(helpUrl: string): Promise<boolean> {
    let changed = false;
    for (;;) {
      const levelName = (level: JadeLevel) =>
        LEVEL_NAMES[LEVELS.indexOf(level)] ?? "Medium";
      const id = await ui.menu(
        "QR Settings",
        [
          {
            id: "density",
            label: `QR Density: ${levelName(settings().qrDensity)}`,
          },
          {
            id: "speed",
            label: `Frame Rate: ${levelName(settings().qrSpeed)}`,
          },
        ],
        { help: true }
      );
      if (id === "back") {
        return changed;
      }
      if (id === "help") {
        await ui.help(helpUrl);
        continue;
      }
      const key = id === "density" ? "qrDensity" : "qrSpeed";
      const pick = await ui.carousel(
        id === "density" ? "QR Density" : "Frame Rate",
        LEVEL_NAMES,
        LEVELS.indexOf(settings()[key])
      );
      const level = LEVELS[pick] ?? "medium";
      if (level !== settings()[key]) {
        settings()[key] = level;
        changed = true;
      }
    }
  }

  const ctx: JadeContext = {
    askOnce,
    camera,
    fresh,
    hint,
    jade,
    name,
    paper,
    settings,
    async showQr(qr) {
      let parts = qr.parts;
      for (;;) {
        const exit = qr.exit ?? TICK;
        const id = await ui.show({
          buttons: [exit.id, "brightness", "options"],
          view: {
            exit,
            interval: qr.fixed ? FRAME_MS.low : FRAME_MS[settings().qrSpeed],
            kind: "qr",
            label: qr.label,
            lines: qr.lines,
            options: true,
            parts,
            xpub: qr.xpub,
          },
        });
        if (id === "brightness") {
          ui.nextQrColour();
        } else if (id === "options") {
          if (qr.xpub) {
            await xpubSettings(ctx);
          } else if ((await qrSettings(qr.helpUrl)) && qr.regenerate) {
            ui.display(busyScreen("Processing..."));
            await ui.wait(200);
            parts = qr.regenerate(DENSITY_BYTES[settings().qrDensity]);
          }
        } else {
          return;
        }
      }
    },
    ui,
    async unavailable() {
      await ui.message(["Not available", "in the playground"]);
    },
  };

  // What the camera of another app can see on Jade's screen, and the
  // SeedQR drawn on paper, which Jade's own camera can read back.
  useShownQr(() => {
    const view = ui.screen.value.view;
    return jade.powered.value && view.kind === "qr"
      ? { app: "jade", label: view.label, parts: view.parts }
      : null;
  });
  useShownQr(() =>
    paper.value
      ? {
          app: "jade",
          label: "SeedQR",
          paper: true,
          parts: [paper.value.digits],
        }
      : null
  );

  function homeState(): HomeState {
    if (jade.session.value) {
      return "active";
    }
    return jade.initialised.value ? "locked" : "uninit";
  }

  /** Changes that must redraw the dashboard: state, and RAM wallets. */
  function stateKey(): string {
    return `${homeState()}:${fresh.value?.connection ?? (fresh.value ? "new" : "none")}`;
  }

  /**
   * Waits for the user on a dashboard screen, unless an app's request
   * comes in or the device's state changes first.
   */
  async function waitHere(
    shown: Promise<string>
  ): Promise<{ id: string } | { task: HostTask } | { changed: true }> {
    const stops: (() => void)[] = [];
    const key = stateKey();
    // oxlint-disable-next-line promise/avoid-new -- settles on a watched change.
    const event = new Promise<{ task: HostTask } | { changed: true }>(
      (resolve) => {
        stops.push(
          watch(
            () => jade.pending.value,
            (task) => {
              if (task && task.kind !== "pair") {
                resolve({ task });
              }
            },
            { immediate: true }
          ),
          watch(stateKey, (now) => {
            if (now !== key) {
              resolve({ changed: true });
            }
          })
        );
      }
    );
    try {
      return await Promise.race([shown.then((id) => ({ id })), event]);
    } finally {
      for (const stop of stops) {
        stop();
      }
    }
  }

  /** A request from the connected app, answered on the device. */
  async function runTask(task: HostTask) {
    let settled = false;
    const stop = watch(
      () => jade.pending.value,
      (now) => {
        // The app gave up (unplugged, or cancelled): back to the home.
        if (!settled && now !== task) {
          ui.interrupt();
        }
      }
    );
    const answer = (ok: boolean, error: string) => {
      settled = true;
      if (ok) {
        jade.approve();
      } else {
        jade.refuse(error);
      }
    };
    try {
      if (task.kind === "unlock") {
        const source = jade.link.value?.transport ?? "usb";
        let ok = true;
        let error: string = JADE_ERRORS.abandoned;
        if (!jade.unlockedFor(source)) {
          if (fresh.value) {
            ok = await setPin(ctx, fresh.value, source);
          } else if (jade.initialised.value) {
            const outcome = await unlock(ctx, source);
            ok = outcome === "ok";
            if (outcome === "wiped") {
              error = JADE_ERRORS.wiped;
            }
          } else {
            // An app asking an empty Jade: set it up, then straight to PIN.
            const wallet = await setUpJade(ctx);
            ok = wallet ? await setPin(ctx, wallet, source) : false;
            if (wallet && !ok) {
              fresh.value = { ...wallet, connection: source };
            }
          }
        }
        answer(ok, error);
      } else if (task.kind === "sign") {
        // Logged out, or another wallet since the request came: refuse
        // rather than show a review made for a different wallet.
        if (jade.session.value?.fingerprint === task.fingerprint) {
          answer(
            await reviewTransaction(ctx, task.review),
            JADE_ERRORS.signDeclined
          );
        } else {
          answer(false, JADE_ERRORS.invalidPsbt);
        }
      } else if (task.kind === "address") {
        answer(
          await confirmAddress(ctx, task.chain, task.index),
          JADE_ERRORS.addressDeclined
        );
      }
    } finally {
      stop();
    }
  }

  /** A wallet in memory: choose how to connect, then set its PIN. */
  async function freshWallet(wallet: FreshWallet) {
    if (!wallet.connection) {
      const id = await ui.menu(
        "Select Connection",
        [
          { id: "usb", label: "USB" },
          { id: "bluetooth", label: "Bluetooth" },
          { id: "qr", label: "QR" },
        ],
        { back: false }
      );
      const connection = id === "bluetooth" || id === "qr" ? id : "usb";
      if (connection === "bluetooth") {
        settings().bluetooth = true;
      }
      fresh.value = { ...wallet, connection };
      return;
    }
    if (wallet.connection === "qr") {
      if (!(await qrPin(ctx, wallet)) && fresh.value) {
        fresh.value = { ...fresh.value, connection: null };
      }
      return;
    }
    const lines =
      wallet.connection === "usb"
        ? [`Connect ${name()}`, "to a compatible wallet", "app"]
        : [`Select ${name()} on`, "the companion app to", "pair it"];
    const result = await waitHere(
      ui.show(
        messageScreen(lines, [], {
          header: { left: BACK, right: HELP, title: name() },
        })
      )
    );
    if ("task" in result) {
      await runTask(result.task);
    } else if ("id" in result && result.id === "help") {
      await ui.help("blkstrm.com/jadewallets");
    } else if ("id" in result && result.id === "back") {
      fresh.value = { ...wallet, connection: null };
    }
  }

  function homeView(state: HomeState, index: number): View {
    const tiles = TILES[state];
    const current = tiles[index % tiles.length];
    const next = tiles[(index + 1) % tiles.length];
    const session = jade.session.value;
    let light: "grey" | "lightgrey" | "highlight" | "clock" = "grey";
    if (state === "locked") {
      light = "lightgrey";
    } else if (state === "active") {
      light = session?.temporary ? "clock" : "highlight";
    }
    const statusText = {
      active: "Active",
      locked: "Initialized",
      uninit: "Uninitialized",
    }[state];
    return {
      footer:
        state === "active"
          ? (session?.fingerprint.toUpperCase() ?? "")
          : FIRMWARE_VERSION,
      kind: "home",
      light,
      name: name(),
      status: statusText,
      tiles: [
        { icon: current?.icon ?? "3", label: current?.label ?? "" },
        { icon: next?.icon ?? "3", label: next?.label ?? "" },
      ],
    };
  }

  // Power, and the loop that runs while it is on. Each power-on is a
  // new generation; a loop from an older one stops.
  let generation = 0;

  function powerOff() {
    generation += 1;
    jade.powerOff();
    ui.turnOff();
    // Whatever was only in memory is gone.
    fresh.value = null;
    askOnce.value = false;
    hint.value = null;
    dimmed.value = false;
    cameraOn.value = false;
  }

  async function qrMode() {
    for (;;) {
      const id = await ui.menu(
        "QR Mode",
        [
          { id: "unlock", label: "QR PIN Unlock" },
          { id: "seedqr", label: "Scan SeedQR" },
        ],
        { help: true }
      );
      if (id === "help") {
        await ui.help("blkstrm.com/qrmode");
        continue;
      }
      if (id === "unlock") {
        await qrPin(ctx, null);
      } else if (id === "seedqr") {
        const mnemonic = await scanSeed(ctx);
        if (mnemonic) {
          await beginTemporary(ctx, mnemonic, "qr");
        }
      }
      return;
    }
  }

  async function dashboard() {
    const waiting = jade.pending.value;
    if (waiting && waiting.kind !== "pair") {
      await runTask(waiting);
      return;
    }
    if (fresh.value && !jade.session.value) {
      await freshWallet(fresh.value);
      return;
    }
    const state = homeState();
    if (homeFor !== state) {
      homeIndex = 0;
      homeFor = state;
    }
    const tiles = TILES[state];
    const result = await waitHere(
      ui.show({
        buttons: [],
        nav(step) {
          homeIndex = (homeIndex + step + tiles.length) % tiles.length;
          ui.refresh(homeView(state, homeIndex));
        },
        select: () => tiles[homeIndex]?.id,
        view: homeView(state, homeIndex),
      })
    );
    if ("task" in result) {
      await runTask(result.task);
      return;
    }
    if (!("id" in result)) {
      return;
    }
    const { id } = result;
    if (id === "options") {
      await options(ctx);
    } else if (id === "setup") {
      const wallet = await setUpJade(ctx);
      if (wallet) {
        fresh.value = wallet;
      }
    } else if (id === "seedqr") {
      const mnemonic = await scanSeed(ctx);
      if (mnemonic) {
        await beginTemporary(ctx, mnemonic, "qr");
      }
    } else if (id === "ready") {
      const ready = await waitHere(readyToPair(ctx).then(() => "back"));
      if ("task" in ready) {
        await runTask(ready.task);
      }
    } else if (id === "qrmode") {
      await qrMode();
    } else if (id === "session") {
      const choice = await sessionMenu(ctx);
      if (choice === "logout") {
        jade.lock();
      } else if (choice === "sleep") {
        powerOff();
      }
    } else if (id === "scan") {
      await scanQr(ctx);
    }
  }

  async function run(mine: number) {
    ui.newSegment();
    try {
      ui.display({ buttons: [], view: { kind: "splash" } });
      await ui.wait(1400);
    } catch {
      return;
    }
    for (;;) {
      if (mine !== generation || !jade.powered.value) {
        return;
      }
      try {
        await dashboard();
      } catch (error) {
        if (mine !== generation || !jade.powered.value) {
          return;
        }
        if (!(error instanceof InterruptedError)) {
          console.error(error);
        }
        ui.newSegment();
      }
    }
  }

  function powerOn() {
    if (jade.powered.value) {
      return;
    }
    jade.powerOn();
    generation += 1;
    run(generation);
  }

  // Bluetooth pairing pops up over whatever is on screen (ble_confirm.c).
  watch(
    () => jade.pending.value,
    async (task) => {
      if (task?.kind !== "pair") {
        ui.closeOverlay();
        return;
      }
      const id = await ui.showOverlay(
        messageScreen(
          ["Confirm Authentication", "Value:", task.code],
          [
            { id: "deny", label: "Deny" },
            { id: "confirm", label: "Confirm" },
          ],
          { header: { left: null, right: null, title: "Pair Device" } }
        )
      );
      if (jade.pending.value !== task) {
        return;
      }
      if (id === "confirm") {
        jade.approve();
      } else {
        jade.refuse("Pairing denied");
      }
    },
    // A request made before Jade's screens were open shows when they open.
    { immediate: true }
  );

  // 90 seconds without a press dims the screen; the next press only
  // wakes it. After the idle timeout (Settings), Jade warns for ten
  // seconds, then powers off; on a USB cable it logs out instead, or
  // only dims when locked (idletimer.c).
  let lastActivity = Date.now();
  /** When the "preparing to sleep" warning went up. */
  let warnedAt = 0;
  const SLEEP_WARNING = messageScreen(
    ["Jade preparing to sleep", "", "Press button to", "keep awake."],
    []
  );

  function sleep() {
    warnedAt = 0;
    ui.closeOverlay();
    if (jade.link.value?.transport !== "usb") {
      powerOff();
    } else if (jade.session.value) {
      // Restarts, as on USB power: logged out, back at the home.
      powerOff();
      powerOn();
    } else {
      dimmed.value = true;
    }
  }

  // A request from an app counts as activity, as a message does (the
  // pairing watch takes the warning down).
  watch(
    () => jade.pending.value,
    () => {
      lastActivity = Date.now();
      warnedAt = 0;
    }
  );

  const idle = setInterval(() => {
    if (!jade.powered.value) {
      return;
    }
    const now = Date.now();
    const minutes = settings().idleTimeout;
    if (warnedAt && now - warnedAt >= 10_000) {
      sleep();
    } else if (
      !warnedAt &&
      minutes > 0 &&
      now - lastActivity >= minutes * 60_000 &&
      !(jade.link.value?.transport === "usb" && !jade.session.value)
    ) {
      warnedAt = now;
      ui.showOverlay(SLEEP_WARNING);
    } else if (!dimmed.value && now - lastActivity > 90_000) {
      dimmed.value = true;
    }
  }, 1000);
  onScopeDispose(() => clearInterval(idle));

  function press(button: "prev" | "next" | "select") {
    if (!jade.powered.value) {
      return;
    }
    lastActivity = Date.now();
    if (warnedAt) {
      warnedAt = 0;
      ui.closeOverlay();
      dimmed.value = false;
      return;
    }
    if (dimmed.value) {
      dimmed.value = false;
      return;
    }
    ui.press(button);
  }

  if (jade.powered.value) {
    generation += 1;
    run(generation);
  }

  return {
    aim,
    cameraOn,
    cameraProgress: computed(() => aim.progress.value),
    dimmed,
    /** Frames read by this computer's own camera, for Jade's. */
    feedCamera(parts: string[]) {
      feed?.(parts);
    },
    highlight: computed(() => THEMES[settings().theme] ?? JADE_GREEN),
    hint,
    name,
    overlay: ui.overlay,
    overlaySelected: ui.overlaySelected,
    paper,
    powerOff,
    powerOn,
    press,
    qrColour: ui.qrColour,
    realCamera,
    screen: computed(() => ui.screen.value.view),
    selected: ui.selected,
    shown: ui.shown,
  };
}

let instance: ReturnType<typeof create> | undefined;

/** The Jade Plus's screen and buttons: one device on the desk. */
export function useJadeScreens() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Jade's screens could not start");
  }
  return instance;
}
