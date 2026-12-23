<template>
  <button
    type="button"
    class="relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-white backdrop-blur-md transition-[background-color,scale] duration-150 ease-out before:absolute before:-inset-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bv-link disabled:cursor-default disabled:opacity-40 motion-safe:active:not-disabled:scale-[0.94]"
    :class="
      tinted ? 'bg-black/20 hover:bg-black/28' : 'bg-white/14 hover:bg-white/22'
    "
    :aria-label="label"
  >
    <BevolutIcon :name="icon" class="size-[22px]" />
  </button>
</template>

<script setup lang="ts">
import type { BevolutIcon } from "~/utils/bevolut";

withDefaults(
  defineProps<{
    icon: BevolutIcon;
    label: string;
    /** Darkens a coloured backdrop, which white wouldn't stand out on. */
    tinted?: boolean;
  }>(),
  { tinted: false }
);
</script>
