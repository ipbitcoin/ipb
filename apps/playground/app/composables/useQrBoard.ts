import type { AppId } from "./usePlaygroundStore";

/**
 * Every playground QR code on screen, so another app's camera can "see"
 * it: a hardware wallet and its companion app sit side by side on one
 * page, and an air gap is crossed by pointing one at the other. Apps
 * register what they show; scanners list what is in view.
 */
export interface ShownQr {
  /** The app whose screen shows it. */
  app: AppId;
  /** What it is, as its app names it: "PSBT", "Address", "Xpub". */
  label: string;
  /** The frames of an animated QR, or the one text of a static one. */
  parts: string[];
  /**
   * Printed or drawn, lying on the desk rather than on the app's screen,
   * so even the app that made it can point its camera at it.
   */
  paper?: boolean;
}

interface Entry extends ShownQr {
  id: string;
  /** When it appeared, so the newest is in front. */
  since: number;
}

function create() {
  const shell = useShell();
  const providers = shallowReactive(
    new Map<string, { since: number; get: () => ShownQr | null }>()
  );
  let nextId = 0;

  /**
   * Shows what `get` returns for as long as the caller's scope lives:
   * an app's singleton (so it survives the app leaving the screen on a
   * phone) or a component.
   */
  function provide(get: () => ShownQr | null) {
    nextId += 1;
    const id = `qr-${nextId}`;
    const entry = { get, since: Date.now() };
    providers.set(id, entry);
    // A code that changes counts as new, so the camera turns to it.
    watch(
      () => get()?.parts[0] ?? "",
      () => {
        entry.since = Date.now();
        providers.set(id, { ...entry });
      }
    );
    onScopeDispose(() => providers.delete(id));
  }

  /** What is in view now, newest first, from apps that are open. */
  const shown = computed<Entry[]>(() =>
    [...providers.entries()]
      .flatMap(([id, provider]) => {
        const qr = provider.get();
        return qr && qr.parts.length > 0 && shell.isOpen(qr.app)
          ? [{ ...qr, id, since: provider.since }]
          : [];
      })
      .toSorted((a, b) => b.since - a.since)
  );

  return { provide, shown };
}

let instance: ReturnType<typeof create> | undefined;

export function useQrBoard() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("QR board could not start");
  }
  return instance;
}

/** Shows a QR code on the board while the calling scope lives. */
export function useShownQr(get: () => ShownQr | null) {
  useQrBoard().provide(get);
}

/** How long a camera takes to read one frame of an animated QR. */
const FRAME_MS = 140;

/**
 * A camera pointed at the board, for `app`: which codes it can see (not
 * its own), which one it is aimed at, and reading it frame by frame.
 */
export function useQrAim(app: AppId) {
  const board = useQrBoard();
  const visible = computed(() =>
    board.shown.value.filter((qr) => qr.app !== app || qr.paper === true)
  );
  const aimedId = ref<string | null>(null);
  const aimed = computed(
    () =>
      visible.value.find((qr) => qr.id === aimedId.value) ??
      visible.value[0] ??
      null
  );
  /** 0 to 1 while frames are read. */
  const progress = ref(0);
  const reading = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function aim(step: number) {
    const list = visible.value;
    if (list.length === 0) {
      return;
    }
    const index = list.findIndex((qr) => qr.id === aimed.value?.id);
    aimedId.value =
      list[(index + step + list.length) % list.length]?.id ?? null;
  }

  function aimAt(id: string) {
    aimedId.value = id;
  }

  /** Settles the read in progress, if any, with nothing. */
  let settle: ((parts: string[] | null) => void) | undefined;

  function stop() {
    clearTimeout(timer);
    reading.value = false;
    progress.value = 0;
    settle?.(null);
    settle = undefined;
  }

  /** Reads the code aimed at, frame by frame; its parts, or null if it went. */
  function read(): Promise<string[] | null> {
    stop();
    const target = aimed.value;
    if (!target) {
      return Promise.resolve(null);
    }
    reading.value = true;
    const total = target.parts.length;
    // oxlint-disable-next-line promise/avoid-new -- frames arrive on a timer, not from another promise.
    return new Promise((resolve) => {
      settle = resolve;
      let seen = 0;
      const next = () => {
        const still = visible.value.find((qr) => qr.id === target.id);
        if (!still) {
          stop();
          return;
        }
        seen += 1;
        progress.value = Math.min(1, seen / total);
        if (seen >= total) {
          reading.value = false;
          settle = undefined;
          resolve(still.parts);
          return;
        }
        timer = setTimeout(next, FRAME_MS);
      };
      timer = setTimeout(next, FRAME_MS * 2);
    });
  }

  onScopeDispose(stop);
  return { aim, aimAt, aimed, progress, read, reading, stop, visible };
}
