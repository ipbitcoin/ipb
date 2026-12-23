<template>
  <button
    type="button"
    class="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-white/14 text-white backdrop-blur-md transition-[background-color,scale] duration-150 ease-out hover:bg-white/22 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bv-link disabled:cursor-default disabled:opacity-40 motion-safe:active:not-disabled:scale-[0.94]"
    :aria-label="label"
  >
    <BevolutIcon :name="icon" class="size-5" />
  </button>
</template>

<script setup lang="ts">
import type { BevolutIcon } from "~/utils/bevolut";

defineProps<{ icon: BevolutIcon; label: string }>();
</script>
