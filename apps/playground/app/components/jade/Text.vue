<template>
  <span
    class="relative inline-block shrink-0 align-top"
    :style="{ height: `${font.lineHeight}px`, width: `${width}px` }"
  >
    <span class="sr-only">{{ text }}</span>
    <span
      v-for="(glyph, index) in glyphs"
      :key="index"
      aria-hidden="true"
      class="absolute"
      :style="glyph"
    />
  </span>
</template>

<script setup lang="ts">
import { JADE_FONTS } from "~/utils/jadeFonts";
import type { JadeFontName } from "~/utils/jadeFonts";
import { textWidth, glyphStyles } from "~/utils/jadeText";

/**
 * Text in Jade's own bitmap fonts (DejaVu Sans, Ubuntu), drawn glyph by
 * glyph from the firmware's atlases, so the screen looks as the device
 * does. Screen readers get the plain text.
 */
const props = withDefaults(
  defineProps<{ text: string; font?: JadeFontName; color?: string }>(),
  { color: "#ffffff", font: "body" }
);

const font = computed(() => JADE_FONTS[props.font]);
const width = computed(() => textWidth(props.text, props.font));
const glyphs = computed(() => glyphStyles(props.text, props.font, props.color));
</script>
