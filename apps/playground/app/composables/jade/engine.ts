import { BACK, HELP, messageScreen, menuScreen } from "~/utils/jadeViews";
import type {
  Choice,
  DigitCell,
  Header,
  Screen,
  View,
} from "~/utils/jadeViews";

/**
 * Jade's screen engine. Flows are written the way the firmware writes
 * them: show a screen, wait for the user's answer, go on. A screen ends
 * when the user selects a button (or a carousel value); powering off or
 * the companion app giving up interrupts whatever is waiting.
 */

export class InterruptedError extends Error {
  constructor() {
    super("Interrupted");
    this.name = "InterruptedError";
  }
}

const OFF: Screen = { buttons: [], view: { kind: "off" } };

function randomDigit(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 10;
}

export function createEngine(options: { flipped: () => boolean }) {
  const screen = shallowRef<Screen>(OFF);
  const selected = ref<string | null>(null);
  /** Bluetooth pairing pops up over any screen. */
  const overlay = shallowRef<Screen | null>(null);
  const overlaySelected = ref<string | null>(null);
  /**
   * The QR background, cycled by the sun button: near-black, greys,
   * white. Jade Plus starts on white, which its camera-facing users
   * scan best; the choice lasts until power-off.
   */
  const qrColour = ref(4);
  /** Counts the screens shown, so a screen reader hears each new one. */
  const shown = ref(0);

  function nextQrColour() {
    qrColour.value = (qrColour.value + 1) % 5;
  }

  let answer: ((id: string) => void) | null = null;
  let fail: ((error: InterruptedError) => void) | null = null;
  let overlayAnswer: ((id: string) => void) | null = null;
  /** Set when the running flow was interrupted: it must not show more. */
  let segment = { aborted: false };

  /** Starts a fresh run of flows, after an interruption. */
  function newSegment() {
    segment = { aborted: false };
  }

  function interrupt() {
    segment.aborted = true;
    const reject = fail;
    answer = null;
    fail = null;
    reject?.(new InterruptedError());
  }

  function check() {
    if (segment.aborted) {
      throw new InterruptedError();
    }
  }

  /**
   * The run a flow belongs to, held across work the engine doesn't see
   * (a PIN check): `still` then stops the flow if that run was
   * interrupted, even when a new one has started since.
   */
  function token(): { aborted: boolean } {
    return segment;
  }

  function still(mine: { aborted: boolean }) {
    if (mine.aborted) {
      throw new InterruptedError();
    }
  }

  /** Shows a screen until the user answers it. */
  function show(next: Screen): Promise<string> {
    check();
    screen.value = next;
    shown.value += 1;
    selected.value = next.initial ?? next.buttons[0] ?? null;
    // oxlint-disable-next-line promise/avoid-new -- the answer comes from a button press.
    return new Promise((resolve, reject) => {
      answer = resolve;
      fail = reject;
    });
  }

  /** Shows a screen with nothing to answer, such as "Processing...". */
  function display(next: Screen) {
    check();
    answer = null;
    fail = null;
    screen.value = next;
    shown.value += 1;
    selected.value = null;
  }

  /** Redraws the screen on show, for screens that change in place. */
  function refresh(view: View) {
    screen.value = { ...screen.value, view };
  }

  function wait(ms: number): Promise<void> {
    const mine = segment;
    // oxlint-disable-next-line promise/avoid-new -- a timer, not a promise chain.
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        if (mine.aborted) {
          reject(new InterruptedError());
        } else {
          resolve();
        }
      }, ms);
    });
  }

  function turnOff() {
    interrupt();
    overlay.value = null;
    overlayAnswer = null;
    screen.value = OFF;
    selected.value = null;
  }

  /** Shows the pairing prompt over the current screen. */
  function showOverlay(next: Screen): Promise<string> {
    overlay.value = next;
    shown.value += 1;
    overlaySelected.value = next.initial ?? next.buttons[0] ?? null;
    // oxlint-disable-next-line promise/avoid-new -- the answer comes from a button press.
    return new Promise((resolve) => {
      overlayAnswer = resolve;
    });
  }

  function closeOverlay() {
    overlay.value = null;
    overlayAnswer = null;
  }

  /** The device's buttons: previous, next, select. */
  function press(button: "prev" | "next" | "select") {
    const onOverlay = overlay.value !== null;
    const target = overlay.value ?? screen.value;
    const current = onOverlay ? overlaySelected : selected;
    const finish = (id: string) => {
      if (onOverlay) {
        const done = overlayAnswer;
        closeOverlay();
        done?.(id);
        return;
      }
      const done = answer;
      answer = null;
      fail = null;
      done?.(id);
    };
    if (button === "select") {
      if (target.select) {
        const result = target.select();
        if (result !== undefined) {
          finish(result);
        }
        return;
      }
      if (current.value) {
        finish(current.value);
      }
      return;
    }
    // Turned upside down, the buttons swap roles.
    let step: 1 | -1 = button === "next" ? 1 : -1;
    if (options.flipped()) {
      step = step === 1 ? -1 : 1;
    }
    if (target.nav) {
      target.nav(step);
      return;
    }
    const list = target.buttons;
    if (list.length === 0) {
      return;
    }
    const index = list.indexOf(current.value ?? "");
    current.value =
      list[(index + step + list.length) % list.length] ?? list[0] ?? null;
  }

  // The firmware's standard dialogs (ui/dialogs.c).

  async function message(lines: string[]) {
    await show(messageScreen(lines, [{ id: "continue", label: "Continue" }]));
  }

  async function yesNo(
    lines: string[],
    opts: {
      title?: string;
      help?: boolean;
      yes?: boolean;
      labels?: [string, string];
    } = {}
  ): Promise<boolean | "help"> {
    const header: Header | null =
      opts.title || opts.help
        ? {
            left: null,
            right: opts.help ? HELP : null,
            title: opts.title ?? "",
          }
        : null;
    const [no, yes] = opts.labels ?? ["No", "Yes"];
    const id = await show(
      messageScreen(
        lines,
        [
          { id: "no", label: no },
          { id: "yes", label: yes },
        ],
        { header, initial: opts.yes ? "yes" : "no" }
      )
    );
    if (id === "help") {
      return "help";
    }
    return id === "yes";
  }

  /** Continue, or the back arrow; "help" when `?` is chosen. */
  async function continueBack(
    lines: string[],
    opts: { title?: string; help?: boolean; back?: boolean } = {}
  ): Promise<boolean | "help"> {
    const header: Header = {
      left: BACK,
      right: opts.help ? HELP : null,
      title: opts.title ?? "",
    };
    const id = await show(
      messageScreen(lines, [{ id: "continue", label: "Continue" }], {
        header,
        initial: opts.back ? "back" : "continue",
      })
    );
    if (id === "help") {
      return "help";
    }
    return id === "continue";
  }

  function menu(
    title: string,
    items: Choice[],
    opts: { back?: boolean; help?: boolean; initial?: string } = {}
  ): Promise<string> {
    return show(menuScreen(title, items, opts));
  }

  /** A value picker: left and right change it, select keeps it. */
  async function carousel(
    title: string,
    values: string[],
    start: number,
    opts: {
      label?: string;
      wrap?: boolean;
      big?: boolean;
      onChange?: (index: number) => void;
    } = {}
  ): Promise<number> {
    let index = start;
    const view = (): View => ({
      big: opts.big,
      kind: "carousel",
      label: opts.label ?? "",
      title,
      value: values[index] ?? "",
    });
    const id = await show({
      buttons: [],
      nav(step) {
        const next = index + step;
        if (opts.wrap === false) {
          index = Math.min(values.length - 1, Math.max(0, next));
        } else {
          index = (next + values.length) % values.length;
        }
        opts.onChange?.(index);
        refresh(view());
      },
      select: () => String(index),
      view: view(),
    });
    return Number(id);
  }

  /**
   * The digit-entry widget. Each cell starts at a random digit for a PIN
   * (zero otherwise); right adds one, left takes one, wrapping through
   * "⌫"; select fixes the digit. ⌫ on the first cell abandons (null).
   */
  async function digits(
    title: string,
    opts: {
      count?: number;
      message?: string;
      masked?: boolean;
      random?: boolean;
      /** Index entry has a tick to finish early. */
      enter?: boolean;
    } = {}
  ): Promise<string | null> {
    const count = opts.count ?? 6;
    const cycle = [
      "0",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "⌫",
      ...(opts.enter ? ["✓"] : []),
    ];
    const entered: string[] = [];
    const start = () => (opts.random === false ? 0 : randomDigit());
    let position = start();
    const view = (): View => ({
      cells: Array.from({ length: count }, (_, cell): DigitCell => {
        if (cell < entered.length) {
          return {
            state: "set",
            value: opts.masked === false ? (entered[cell] ?? "") : "*",
          };
        }
        if (cell === entered.length) {
          return { state: "selected", value: cycle[position] ?? "" };
        }
        return { state: "empty", value: "" };
      }),
      kind: "digits",
      message: opts.message ?? "",
      title,
    });
    const id = await show({
      buttons: [],
      nav(step) {
        position = (position + step + cycle.length) % cycle.length;
        refresh(view());
      },
      select(): string | undefined {
        const value = cycle[position] ?? "";
        if (value === "⌫") {
          if (entered.length === 0) {
            return "abandon";
          }
          entered.pop();
          position = start();
          refresh(view());
          return;
        }
        if (value === "✓") {
          return entered.length > 0 ? "done" : undefined;
        }
        entered.push(value);
        if (entered.length < count) {
          position = start();
          refresh(view());
        }
        return entered.length === count ? "done" : undefined;
      },
      view: view(),
    });
    return id === "done" ? entered.join("") : null;
  }

  /** "Learn more:" and a QR code of the help page, until `=`. */
  async function help(url: string) {
    for (;;) {
      const id = await show({
        buttons: ["back", "brightness"],
        view: { footer: null, kind: "qrSide", lines: ["Learn more:"], url },
      });
      if (id === "back") {
        return;
      }
      nextQrColour();
    }
  }

  return {
    carousel,
    closeOverlay,
    continueBack,
    digits,
    display,
    help,
    interrupt,
    menu,
    message,
    newSegment,
    nextQrColour,
    overlay,
    overlaySelected,
    press,
    qrColour,
    refresh,
    screen,
    selected,
    show,
    showOverlay,
    shown,
    still,
    token,
    turnOff,
    wait,
    yesNo,
  };
}

export type JadeEngine = ReturnType<typeof createEngine>;

/** "Processing..." and the like: one line, no buttons. */
export function busyScreen(text: string): Screen {
  return messageScreen([text], []);
}
