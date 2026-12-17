<template>
  <!-- How full a block is: the size as text over a thin fill bar. -->
  <span class="block min-w-16">
    <span class="block text-right text-xs whitespace-nowrap tabular-nums">
      {{ label }}
    </span>
    <span class="mt-1 block h-1 overflow-hidden rounded-full bg-white/10">
      <span
        class="block h-full origin-left rounded-full bg-(--mp-link)"
        :style="{ transform: `scaleX(${clamped})` }"
      />
    </span>
  </span>
</template>

<script setup lang="ts">
const props = defineProps<{ ratio: number; label: string }>();

const clamped = computed(() =>
  Math.min(1, Math.max(props.ratio > 0 ? 0.02 : 0, props.ratio))
);
</script>
