<template>
  <div
    class="flex items-start gap-3 rounded-[18px] p-3.5 text-[14px] leading-snug text-pretty"
    :class="
      tone === 'danger'
        ? 'bg-[#3a1519] text-[#ffc9ce]'
        : 'bg-bv-card text-white/80'
    "
  >
    <BevolutIcon
      :name="icon"
      class="mt-px size-5 shrink-0"
      :class="tone === 'danger' ? 'text-bv-down' : 'text-bv-link'"
    />
    <div class="min-w-0 flex-1"><slot /></div>
  </div>
</template>

<script setup lang="ts">
import type { BevolutIcon } from "~/utils/bevolut";

withDefaults(defineProps<{ icon?: BevolutIcon; tone?: "info" | "danger" }>(), {
  icon: "info",
  tone: "info",
});
</script>
