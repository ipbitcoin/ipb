<template>
  <div class="w-fit rounded-[24px] bg-white p-4" role="img" :aria-label="label">
    <!-- An SVG that uqr draws from the text: no user markup. -->
    <div class="size-[196px] [&>svg]:size-full" v-html="svg" />
  </div>
</template>

<script setup lang="ts">
import { renderSVG } from "uqr";

const props = defineProps<{ text: string; label: string }>();
const svg = computed(() => renderSVG(props.text, { border: 0, ecc: "M" }));
</script>
