<template>
  <!-- Sparrow's help label: a question mark that explains on hover or focus. -->
  <span class="group relative ml-2.5 inline-flex shrink-0">
    <span
      tabindex="0"
      role="img"
      :aria-label="text"
      class="inline-flex rounded-full text-[#8b8d94] outline-none focus-visible:ring-2 focus-visible:ring-(--sp-focus)"
    >
      <SparrowIcon name="help" class="text-[13px]" />
    </span>
    <span
      role="tooltip"
      class="pointer-events-none invisible absolute top-full left-1/2 z-30 mt-1.5 w-max max-w-80 -translate-x-1/2 rounded-[3px] bg-[#1e1e1e]/92 px-2 py-1.5 text-[12px] leading-snug whitespace-pre-line text-white opacity-0 shadow transition-opacity delay-200 duration-100 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
    >
      {{ text }}
    </span>
  </span>
</template>

<script setup lang="ts">
defineProps<{ text: string }>();
</script>
