<template>
  <BlockstreamScreen :route="route" />
</template>

<script setup lang="ts">
import type { BlockstreamRoute } from "~/composables/useBlockstream";

/** A screen inside the desktop drawer: its header offers to close it. */
defineProps<{ route: BlockstreamRoute }>();
provideBlockstreamDrawer();
</script>
