<template>
  <!-- What is held in one currency, and what it is worth. -->
  <button
    type="button"
    class="flex w-full cursor-pointer items-center gap-3 px-4 py-[18px] text-left text-[16px] leading-5 tracking-[-0.01em] transition-colors duration-100 hover:bg-white/4 active:bg-white/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bv-link"
  >
    <BevolutCoinIcon :asset="asset" class="size-10" />
    <!-- What doesn't fit of the hint wraps out of sight, whole parts at a time. -->
    <span class="min-w-0 flex-1">
      <span class="block truncate">{{ title }}</span>
      <span
        v-if="hint"
        class="mt-0.5 block h-[18px] overflow-hidden text-[14px] leading-[18px] text-bv-muted"
        >{{ hint }}</span
      >
    </span>
    <span class="shrink-0 text-right" :class="hint ? 'self-start' : ''">
      <span class="block">{{ value }}</span>
      <span
        v-if="$slots.default"
        class="mt-0.5 block text-[14px] leading-[18px]"
        ><slot
      /></span>
    </span>
  </button>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    asset: "eur" | "btc";
    title: string;
    hint?: string;
    value: string;
  }>(),
  { hint: "" }
);
</script>
