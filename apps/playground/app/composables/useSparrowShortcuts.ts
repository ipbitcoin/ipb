/** What a Sparrow menu shortcut does. */
export type SparrowShortcut = "open" | "settings" | "hide" | "refresh" | "lock";

const KEYS: Record<string, SparrowShortcut> = {
  ",": "settings",
  l: "lock",
  o: "open",
  r: "refresh",
};

/** Sparrow's menu shortcuts: Ctrl, or ⌘ on a Mac, with a key. */
export function useSparrowShortcuts() {
  const mac = import.meta.client && /Mac|iPhone|iPad/.test(navigator.userAgent);

  /** How a menu shows a shortcut, as "Ctrl+O" or "⌘O". */
  function shortcut(key: string, shift = false): string {
    return mac
      ? `${shift ? "⇧" : ""}⌘${key}`
      : `Ctrl+${shift ? "Shift+" : ""}${key}`;
  }

  /** The shortcut a key press is, if it is one. */
  function match(event: KeyboardEvent): SparrowShortcut | null {
    const modifier = mac ? event.metaKey : event.ctrlKey;
    if (!modifier || event.altKey) {
      return null;
    }
    const key = event.key.toLowerCase();
    if (event.shiftKey) {
      return key === "h" ? "hide" : null;
    }
    return KEYS[key] ?? null;
  }

  return { match, shortcut };
}
