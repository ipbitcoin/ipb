<template>
  <button
    type="button"
    class="flex w-full cursor-pointer items-start gap-3 px-4 py-[18px] text-left text-[16px] leading-5 tracking-[-0.01em] transition-colors duration-100 max-[359px]:gap-2 max-[359px]:text-[13px] hover:bg-white/5 active:bg-white/9 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bv-link"
  >
    <BevolutTxIcon :entry="entry" class="size-10" />
    <span class="min-w-0 flex-1">
      <span class="block truncate">{{ t(`bevolut.kinds.${entry.kind}`) }}</span>
      <span class="mt-0.5 block text-[14px] leading-[18px] text-white/60">
        {{ when(entry.time) }}
      </span>
    </span>
    <span class="shrink-0 text-right">
      <span
        class="block"
        :class="entry.failed ? 'text-white/50 line-through' : ''"
        >{{ mask(amounts.main) }}</span
      >
      <span
        v-if="state"
        class="mt-0.5 block text-[14px] leading-[18px] text-white/60"
        >{{ state }}</span
      >
      <span
        v-else-if="amounts.other"
        class="mt-0.5 block text-[14px] leading-[18px] text-white/60"
        >{{ mask(amounts.other) }}</span
      >
    </span>
  </button>
</template>

<script setup lang="ts">
import type { BevolutEntry } from "~/composables/useBevolut";

const props = defineProps<{ entry: BevolutEntry }>();
const { t } = useI18n();
const { btc, euros, mask, when } = useBevolutFormat();

const state = computed(() => {
  if (props.entry.failed) {
    return t("bevolut.states.failed");
  }
  return props.entry.pending ? t("bevolut.states.pending") : "";
});

/**
 * What came in on top; below it what a trade took, or how a transaction on
 * the chain is doing.
 */
const amounts = computed(() => {
  const { cents, kind, sats } = props.entry;
  const euro = euros(cents, { signed: true });
  const bitcoin = btc(sats, { signed: true });
  if (kind === "buy") {
    return { main: bitcoin, other: euro };
  }
  if (kind === "sell") {
    return { main: euro, other: bitcoin };
  }
  return { main: kind === "topUp" ? euro : bitcoin, other: "" };
});
</script>
