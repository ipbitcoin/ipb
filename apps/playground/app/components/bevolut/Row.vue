<template>
  <!-- A label and its value, one line of a details card. -->
  <div class="flex items-start justify-between gap-4 px-4 py-3 text-[15px]">
    <dt class="min-w-0 text-pretty text-bv-muted">{{ label }}</dt>
    <dd
      class="max-w-[68%] shrink-0 text-right font-medium wrap-anywhere tabular-nums"
    >
      <slot />
    </dd>
  </div>
</template>

<script setup lang="ts">
defineProps<{ label: string }>();
</script>
