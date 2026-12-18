<template>
  <svg
    :viewBox="glyph[0]"
    class="inline-block h-[1em] w-auto shrink-0 fill-current"
    aria-hidden="true"
  >
    <path :d="glyph[1]" />
  </svg>
</template>

<script setup lang="ts">
import { SPARROW_GLYPHS } from "~/utils/sparrowGlyphs";
import type { SparrowGlyph } from "~/utils/sparrowGlyphs";

const props = defineProps<{ name: SparrowGlyph }>();
const glyph = computed(() => SPARROW_GLYPHS[props.name]);
</script>
