<template>
  <!-- How far a price moved: "▲ 1,04%". -->
  <span class="inline-flex items-center gap-1 tabular-nums" :class="colour">
    <svg
      viewBox="0 0 10 9"
      class="size-[0.72em]"
      :class="ratio < 0 ? 'rotate-180' : ''"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        d="M4.1.9a1 1 0 0 1 1.8 0l3.6 6.2a1 1 0 0 1-.9 1.5H1.4a1 1 0 0 1-.9-1.5z"
      />
    </svg>
    <span class="sr-only">{{
      t(ratio < 0 ? "bevolut.common.fell" : "bevolut.common.rose")
    }}</span>
    {{ percent(ratio) }}
  </span>
</template>

<script setup lang="ts">
/** `plain` keeps the text's own colour, over a coloured background. */
const props = withDefaults(defineProps<{ ratio: number; plain?: boolean }>(), {
  plain: false,
});
const { t } = useI18n();
const { percent } = useBevolutFormat();
const colour = computed(() => {
  if (props.plain) {
    return "";
  }
  return props.ratio < 0 ? "text-bv-down" : "text-bv-up";
});
</script>
