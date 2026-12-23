<template>
  <!-- What is held in one currency, and what it is worth. -->
  <button
    type="button"
    class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors duration-100 hover:bg-white/4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bv-link"
  >
    <BevolutCoinIcon :asset="asset" class="size-10" />
    <span class="min-w-0 flex-1">
      <span class="block truncate text-[16px] font-medium">{{ title }}</span>
      <span
        v-if="hint"
        class="mt-0.5 block truncate text-[14px] text-bv-muted tabular-nums"
        >{{ hint }}</span
      >
    </span>
    <span class="shrink-0 text-right">
      <span class="block text-[16px] font-medium tabular-nums">{{
        value
      }}</span>
      <span v-if="$slots.default" class="mt-0.5 block text-[14px]"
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
