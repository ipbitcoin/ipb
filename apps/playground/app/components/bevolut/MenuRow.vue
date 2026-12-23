<template>
  <!-- A line that leads somewhere, in a sheet or on a card. -->
  <button
    type="button"
    class="flex w-full min-h-[52px] cursor-pointer items-center gap-4 px-4 py-4 text-left tracking-[-0.01em] transition-colors duration-100 hover:bg-white/4 active:bg-white/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bv-link"
  >
    <slot name="icon"
      ><BevolutIcon :name="icon" class="-my-0.5 size-6 shrink-0 self-start"
    /></slot>
    <span class="min-w-0 flex-1">
      <span class="block truncate text-[16px] leading-5">{{ title }}</span>
      <span
        v-if="hint"
        class="mt-px block text-[14px] leading-[18px] text-pretty text-bv-muted"
        >{{ hint }}</span
      >
    </span>
    <BevolutIcon name="chevronRight" class="size-5 shrink-0 text-bv-muted" />
  </button>
</template>

<script setup lang="ts">
import type { BevolutIcon } from "~/utils/bevolut";

withDefaults(
  defineProps<{ icon?: BevolutIcon; title: string; hint?: string }>(),
  { hint: "", icon: "info" }
);
</script>
