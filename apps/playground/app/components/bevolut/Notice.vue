<template>
  <div
    class="flex items-start gap-3 rounded-[18px] bg-bv-card p-3.5 text-[14px] leading-snug text-pretty text-white/80"
  >
    <BevolutIcon :name="icon" class="mt-px size-5 shrink-0 text-bv-link" />
    <div class="min-w-0 flex-1"><slot /></div>
  </div>
</template>

<script setup lang="ts">
import type { BevolutIcon } from "~/utils/bevolut";

withDefaults(defineProps<{ icon?: BevolutIcon }>(), { icon: "info" });
</script>
