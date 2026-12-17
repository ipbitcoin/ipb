<template>
  <button
    type="button"
    class="grid size-10 cursor-pointer place-items-center rounded-full transition-[opacity,background-color] duration-100 focus-visible:outline-2 focus-visible:outline-bw-link active:opacity-50"
    :class="inverse ? 'text-white' : 'bg-bw-light text-bw-navy'"
    :aria-label="label"
  >
    <BwIcon :name="icon" class="size-5" />
  </button>
</template>

<script setup lang="ts">
import type { BwIconName } from "./Icon.vue";

withDefaults(
  defineProps<{ icon: BwIconName; label: string; inverse?: boolean }>(),
  { inverse: false }
);
</script>
