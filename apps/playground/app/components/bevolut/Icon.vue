<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="drawing.width ?? 2.3"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path
      v-if="drawing.fill"
      :d="drawing.fill"
      fill="currentColor"
      fill-rule="evenodd"
      stroke="none"
    />
    <path v-for="line in drawing.lines" :key="line" :d="line" />
  </svg>
</template>

<script setup lang="ts">
import { BEVOLUT_ICONS } from "~/utils/bevolut";
import type { BevolutIcon } from "~/utils/bevolut";

const props = defineProps<{ name: BevolutIcon }>();
const drawing = computed(() => BEVOLUT_ICONS[props.name]);
</script>
