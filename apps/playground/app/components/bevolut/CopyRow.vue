<template>
  <!-- A value to copy: the whole row is the button. -->
  <button
    type="button"
    class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors duration-100 hover:bg-white/4 active:bg-white/8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bv-link"
    @click="copy(value)"
  >
    <span class="min-w-0 flex-1">
      <span class="block text-[13px] text-bv-muted">{{ label }}</span>
      <span class="mt-0.5 block text-[16px] tracking-[-0.01em] wrap-anywhere">{{
        shown || value
      }}</span>
    </span>
    <BevolutIcon name="copy" class="size-5 shrink-0 text-bv-link" />
    <span class="sr-only">{{ t("bevolut.common.copy") }}</span>
  </button>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string;
    /** What is copied. */
    value: string;
    /** The same spaced out for reading. */
    shown?: string;
  }>(),
  { shown: "" }
);
const { t } = useI18n();
const copy = useBevolutCopy();
</script>
