<template>
  <!-- The row of round actions under a balance. -->
  <ul class="grid grid-cols-4">
    <li v-for="action in actions" :key="action.icon">
      <button
        type="button"
        class="group flex w-full cursor-pointer flex-col items-center gap-2 rounded-2xl text-[13px] leading-tight font-medium focus-visible:outline-2 focus-visible:outline-bv-link"
        @click="action.run()"
      >
        <span
          class="grid size-[50px] place-items-center rounded-full bg-white/18 backdrop-blur-md transition-[background-color,scale] duration-150 ease-out group-hover:bg-white/26 motion-safe:group-active:scale-[0.94]"
        >
          <BevolutIcon :name="action.icon" class="size-[22px]" />
        </span>
        <span class="max-w-[84px] text-balance">{{ action.label }}</span>
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { BevolutIcon } from "~/utils/bevolut";

defineProps<{
  actions: { icon: BevolutIcon; label: string; run: () => void }[];
}>();
</script>
