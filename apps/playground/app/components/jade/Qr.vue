<template>
  <svg
    :width="size * scale"
    :height="size * scale"
    :viewBox="`0 0 ${size} ${size}`"
    shape-rendering="crispEdges"
    class="block"
    role="img"
    :aria-label="label"
  >
    <path :d="path" fill="#000" />
  </svg>
</template>

<script setup lang="ts">
import { encode } from "uqr";

/**
 * A QR code drawn as Jade draws it: black modules at a whole-number
 * scale, no quiet zone (the background around it is the margin).
 */
const props = withDefaults(
  defineProps<{
    /** Text, or the modules when they are already known. */
    text?: string;
    modules?: boolean[][];
    /** Largest size in pixels; the scale is the biggest whole number that fits. */
    max?: number;
    /** A fixed scale instead. */
    fixed?: number;
    label?: string;
  }>(),
  { fixed: 0, label: "QR code", max: 165, modules: undefined, text: "" }
);

const data = computed<boolean[][]>(() => {
  if (props.modules) {
    return props.modules;
  }
  return props.text ? encode(props.text, { border: 0, ecc: "L" }).data : [];
});

const size = computed(() => data.value.length);
const scale = computed(
  () =>
    props.fixed || Math.max(1, Math.floor(props.max / Math.max(1, size.value)))
);

const path = computed(() => {
  let d = "";
  data.value.forEach((row, y) => {
    row.forEach((dark, x) => {
      if (dark) {
        d += `M${x} ${y}h1v1h-1z`;
      }
    });
  });
  return d;
});
</script>
