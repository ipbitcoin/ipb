<template>
  <JadeGlyph
    v-if="button.glyph"
    :set="button.glyph.set"
    :char="button.glyph.char"
    :label="NAMES[button.id] ?? button.id"
  />
  <JadeText v-else-if="button.text" :text="button.text" font="title" />
</template>

<script setup lang="ts">
import type { HeaderButton } from "~/utils/jadeViews";

/** A title-bar button's face: a symbol, or "?" / "X" in the title font. */
defineProps<{ button: HeaderButton }>();

const NAMES: Record<string, string> = {
  back: "Back",
  brightness: "QR brightness",
  next: "Next",
  tick: "Confirm",
};
</script>
