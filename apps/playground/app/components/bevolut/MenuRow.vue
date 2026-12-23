<template>
  <!-- A line that leads somewhere, in a sheet or on a card. -->
  <button
    type="button"
    class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors duration-100 hover:bg-white/4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bv-link"
  >
    <span
      class="grid size-10 shrink-0 place-items-center rounded-full bg-bv-raised text-white"
    >
      <slot name="icon"><BevolutIcon :name="icon" class="size-5" /></slot>
    </span>
    <span class="min-w-0 flex-1">
      <span class="block text-[16px] leading-snug font-medium">{{
        title
      }}</span>
      <span
        v-if="hint"
        class="mt-0.5 block text-[13px] leading-snug text-pretty text-bv-muted"
        >{{ hint }}</span
      >
    </span>
    <slot name="end">
      <BevolutIcon name="chevronRight" class="size-5 shrink-0 text-bv-muted" />
    </slot>
  </button>
</template>

<script setup lang="ts">
import type { BevolutIcon } from "~/utils/bevolut";

withDefaults(
  defineProps<{ icon?: BevolutIcon; title: string; hint?: string }>(),
  { hint: "", icon: "info" }
);
</script>
