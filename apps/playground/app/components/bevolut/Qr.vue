<template>
  <div class="w-fit rounded-[20px] bg-white p-4" role="img" :aria-label="label">
    <!-- An SVG that uqr draws from the text: no user markup. -->
    <div
      class="[&>svg]:size-full"
      :class="small ? 'size-[148px]' : 'size-[196px]'"
      v-html="svg"
    />
  </div>
</template>

<script setup lang="ts">
import { renderSVG } from "uqr";

const props = withDefaults(
  defineProps<{ text: string; label: string; small?: boolean }>(),
  { small: false }
);
const svg = computed(() => renderSVG(props.text, { border: 0, ecc: "M" }));
</script>
