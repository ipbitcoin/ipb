<template>
  <span class="block overflow-hidden" :style="{ width: `${width}px` }">
    <span ref="inner" class="inline-block whitespace-nowrap">
      <JadeText :text="text" :font="font" />
    </span>
  </span>
</template>

<script setup lang="ts">
import type { JadeFontName } from "~/utils/jadeFonts";
import { textWidth } from "~/utils/jadeText";

/**
 * A label wider than its box scrolls while selected, as on Jade: 40px a
 * second, pausing 1.6s at each end, back and forth; it snaps back when
 * the selection moves on. With reduced motion it goes once, then stops.
 */
const props = withDefaults(
  defineProps<{
    text: string;
    width: number;
    active: boolean;
    font?: JadeFontName;
  }>(),
  { font: "body" }
);

const inner = useTemplateRef<HTMLElement>("inner");
let animation: Animation | undefined;
const reduced = globalThis.matchMedia?.(
  "(prefers-reduced-motion: reduce)"
).matches;

watch(
  [() => props.active, () => props.text, inner],
  () => {
    animation?.cancel();
    const overflow = textWidth(props.text, props.font) - props.width;
    const element = inner.value;
    if (!props.active || overflow <= 0 || !element) {
      return;
    }
    const travel = (overflow / 40) * 1000;
    const pause = 1600;
    const total = 2 * travel + 2 * pause;
    animation = element.animate(
      [
        { offset: 0, transform: "translateX(0)" },
        { offset: pause / total, transform: "translateX(0)" },
        {
          offset: (pause + travel) / total,
          transform: `translateX(-${overflow}px)`,
        },
        {
          offset: (2 * pause + travel) / total,
          transform: `translateX(-${overflow}px)`,
        },
        { offset: 1, transform: "translateX(0)" },
      ],
      {
        duration: total,
        easing: `steps(${Math.max(1, Math.round(total / 50))})`,
        // With reduced motion, one pass back and forth, then still.
        iterations: reduced ? 1 : Infinity,
      }
    );
  },
  { immediate: true }
);

onBeforeUnmount(() => animation?.cancel());
</script>
