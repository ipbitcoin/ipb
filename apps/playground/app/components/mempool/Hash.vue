<template>
  <!-- Ellipsis in the middle, as much as the width allows: the full value
       stays in the DOM for copying and screen readers. -->
  <span class="inline-flex max-w-full min-w-0 font-mono" :title="value">
    <span class="truncate">{{ head }}</span>
    <span class="shrink-0">{{ tailText }}</span>
  </span>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ value: string; tail?: number }>(), {
  tail: 6,
});

const head = computed(() =>
  props.value.length > props.tail * 2
    ? props.value.slice(0, -props.tail)
    : props.value
);
const tailText = computed(() =>
  props.value.length > props.tail * 2 ? props.value.slice(-props.tail) : ""
);
</script>
