<template>
  <span
    v-if="style"
    class="inline-block shrink-0"
    :style="style"
    :role="label ? 'img' : undefined"
    :aria-label="label || undefined"
    :aria-hidden="label ? undefined : 'true'"
  />
</template>

<script setup lang="ts">
import type { JadeGlyphSet } from "~/utils/jadeGlyphs";
import { symbolStyle } from "~/utils/jadeText";

/** One of Jade's symbol glyphs: arrows, tick, USB, battery, home icons. */
const props = withDefaults(
  defineProps<{
    set: JadeGlyphSet;
    char: string;
    color?: string;
    label?: string;
  }>(),
  { color: "#ffffff", label: "" }
);

const style = computed(() => symbolStyle(props.set, props.char, props.color));
</script>
