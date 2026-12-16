import { APP_IDS } from "./usePlaygroundStore";
import type { AppId } from "./usePlaygroundStore";

/** The app a DOM node belongs to, from its window's `data-window`. */
function windowOf(target: EventTarget | null): AppId | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const name = target.closest<HTMLElement>("[data-window]")?.dataset.window;
  return APP_IDS.find((id) => id === name) ?? null;
}

/**
 * Desktop windows trade places when one's title bar is dropped on another.
 * The order lives in the store's list of open apps, so it is kept.
 */
export function useWindowDrag() {
  const store = usePlaygroundStore();
  const dragged = useState<AppId | null>("window-dragged", () => null);
  const over = useState<AppId | null>("window-over", () => null);

  function start(app: AppId, event: DragEvent) {
    dragged.value = app;
    if (event.dataTransfer) {
      // Firefox only starts a drag that carries data.
      event.dataTransfer.setData("text/plain", app);
      event.dataTransfer.effectAllowed = "move";
    }
  }

  function end() {
    dragged.value = null;
    over.value = null;
  }

  function swap(from: AppId, to: AppId) {
    store.value.open = store.value.open.map((app) => {
      if (app === from) {
        return to;
      }
      return app === to ? from : app;
    });
  }

  /** On the workspace: tracks the window under the pointer, allows a drop. */
  function onDragover(event: DragEvent) {
    if (!dragged.value) {
      return;
    }
    const target = windowOf(event.target);
    over.value = target === dragged.value ? null : target;
    if (over.value) {
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "move";
      }
    }
  }

  function onDrop(event: DragEvent) {
    event.preventDefault();
    if (dragged.value && over.value) {
      swap(dragged.value, over.value);
    }
    end();
  }

  return { dragged, end, onDragover, onDrop, over, start };
}
