<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.5"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="(d, index) in BLOCKSTREAM_ICONS[name]" :key="index" :d="d" />
  </svg>
</template>

<script setup lang="ts">
import { BLOCKSTREAM_ICONS } from "~/utils/blockstream";
import type { BlockstreamIcon } from "~/utils/blockstream";

defineProps<{ name: BlockstreamIcon }>();
</script>
