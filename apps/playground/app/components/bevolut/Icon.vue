<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="name === 'more' ? 3.4 : 2.1"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="(d, index) in BEVOLUT_ICONS[name]" :key="index" :d="d" />
  </svg>
</template>

<script setup lang="ts">
import { BEVOLUT_ICONS } from "~/utils/bevolut";
import type { BevolutIcon } from "~/utils/bevolut";

defineProps<{ name: BevolutIcon }>();
</script>
