import type { AppId } from "./usePlaygroundStore";

function create() {
  const store = usePlaygroundStore();
  const router = useRouter();
  const localePath = useLocalePath();
  /** Big enough to show apps side by side, in windows. */
  const desktop = ref(false);
  const query = window.matchMedia("(min-width: 1024px)");
  desktop.value = query.matches;
  query.addEventListener("change", (event) => {
    desktop.value = event.matches;
  });

  /** Where the mempool.space window is, e.g. "/tx/<txid>". */
  const mempoolPath = ref("/");
  /** An address handed to the faucet by another app, e.g. BlueWallet. */
  const faucetAddress = ref("");

  function mempoolSuffix() {
    return mempoolPath.value === "/" ? "" : mempoolPath.value;
  }

  function isOpen(app: AppId): boolean {
    return store.value.open.includes(app);
  }

  /** Scrolls an app's window into view: a new one may open off screen. */
  function reveal(app: AppId) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    document.querySelector(`#window-${app}`)?.scrollIntoView({
      behavior: reduce.matches ? "auto" : "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }

  /**
   * Desktop: adds the app's window to the workspace and brings it into
   * view. Phone: the app fills the screen, and the back button returns
   * to the home screen.
   */
  async function openApp(app: AppId) {
    if (!isOpen(app)) {
      store.value.open = [...store.value.open, app];
    }
    if (desktop.value) {
      await nextTick();
      reveal(app);
    } else {
      const suffix = app === "mempool" ? mempoolSuffix() : "";
      await router.push(localePath(`/${app}${suffix}`));
    }
  }

  /**
   * Opens Jade and puts the keyboard on the device, to answer there what
   * an app asks (a PIN, a confirmation).
   */
  async function focusJade() {
    await openApp("jade");
    for (let frame = 0; frame < 30; frame += 1) {
      const device = document.querySelector<HTMLElement>("[data-jade-device]");
      if (device) {
        device.focus({ preventScroll: true });
        device.scrollIntoView({ block: "nearest", inline: "nearest" });
        return;
      }
      // oxlint-disable-next-line promise/avoid-new -- waits one frame for the route to render.
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      });
    }
  }

  async function closeApp(app: AppId) {
    store.value.open = store.value.open.filter((open) => open !== app);
    // A URL that still names the app would open it again on reload.
    const named = router.currentRoute.value.path.split("/").includes(app);
    if (!desktop.value || named) {
      await router.push(localePath("/"));
    }
  }

  /** Opens mempool.space at a path; the URL follows, so it can be shared. */
  async function openExplorer(path: string) {
    mempoolPath.value = path || "/";
    if (!isOpen("mempool")) {
      store.value.open = [...store.value.open, "mempool"];
    }
    await router.push(localePath(`/mempool${mempoolSuffix()}`));
  }

  /** Opens the faucet with an address filled in. */
  async function openFaucet(address: string) {
    faucetAddress.value = address;
    await openApp("faucet");
  }

  return {
    closeApp,
    desktop,
    faucetAddress,
    focusJade,
    isOpen,
    mempoolPath,
    openApp,
    openExplorer,
    openFaucet,
  };
}

let instance: ReturnType<typeof create> | undefined;

/** Which apps are open, and moving between them. */
export function useShell() {
  if (!instance) {
    instance = effectScope(true).run(create);
  }
  if (!instance) {
    throw new Error("Shell could not start");
  }
  return instance;
}
