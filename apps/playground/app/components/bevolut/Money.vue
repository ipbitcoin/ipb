<template>
  <!-- A big balance, its decimals smaller. -->
  <span class="font-bold tracking-[-0.02em] whitespace-nowrap tabular-nums">
    <template v-if="hidden"
      ><span aria-hidden="true">••••••</span
      ><span class="sr-only">{{ t("bevolut.common.hidden") }}</span></template
    >
    <template v-else
      >{{ parts.large
      }}<span class="text-[0.54em] tracking-[-0.01em]">{{
        parts.small
      }}</span></template
    >
  </span>
</template>

<script setup lang="ts">
const props = withDefaults(defineProps<{ cents: number; hidden?: boolean }>(), {
  hidden: false,
});
const { t } = useI18n();
const { euroParts } = useBevolutFormat();
const parts = computed(() => euroParts(props.cents));
</script>
