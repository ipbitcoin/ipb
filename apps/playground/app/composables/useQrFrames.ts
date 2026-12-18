import { renderSVG } from "uqr";

/**
 * An animated QR code: the frames of a UR shown one after another, as
 * hardware wallets and Sparrow show PSBTs that won't fit in one code.
 * A single frame stays still. The SVG is drawn by uqr from the text.
 */
export function useQrFrames(
  parts: () => string[],
  options: { interval?: number; border?: number } = {}
) {
  const index = ref(0);
  let timer: ReturnType<typeof setInterval> | undefined;
  const reduced =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  watch(
    () => parts().join("\n"),
    () => {
      index.value = 0;
      clearInterval(timer);
      const count = parts().length;
      if (count > 1) {
        // Frames must change for an animated code to be read at all, so
        // reduced motion slows them down rather than stopping them.
        timer = setInterval(
          () => {
            index.value = (index.value + 1) % count;
          },
          reduced ? 900 : (options.interval ?? 250)
        );
      }
    },
    { immediate: true }
  );
  onScopeDispose(() => clearInterval(timer));

  const text = computed(() => parts()[index.value] ?? "");
  const svg = computed(() =>
    text.value
      ? renderSVG(text.value, { border: options.border ?? 0, ecc: "L" })
      : ""
  );
  return {
    count: computed(() => parts().length),
    index,
    svg,
    text,
  };
}
