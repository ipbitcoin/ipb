<template>
  <div
    class="flex items-baseline gap-4 text-[13px] leading-none text-neutral-600 tabular-nums"
  >
    <span class="inline-flex items-baseline gap-1.5">
      <span
        class="size-1.5 self-center rounded-full"
        :class="
          status
            ? status.paused
              ? 'bg-neutral-400'
              : 'bg-emerald-500'
            : 'bg-neutral-300'
        "
        aria-hidden="true"
      />
      <span
        class="font-mono text-[11px] tracking-[0.12em] text-neutral-500 uppercase"
        >{{ t("shell.block") }}</span
      >
      <span class="font-medium text-neutral-950">{{
        status ? formatNumber(status.tipHeight, locale) : "—"
      }}</span>
    </span>
    <span v-if="status" class="inline-flex items-baseline gap-1.5">
      <span
        class="font-mono text-[11px] tracking-[0.12em] text-neutral-500 uppercase"
        >{{ t("shell.next") }}</span
      >
      <span class="font-medium text-neutral-950">{{
        status.paused ? t("shell.paused") : countdown(status.nextBlockAt, now)
      }}</span>
    </span>
    <span
      v-if="status && !compact"
      class="hidden items-baseline gap-1.5 xl:inline-flex"
    >
      <span
        class="font-mono text-[11px] tracking-[0.12em] text-neutral-500 uppercase"
        >mempool</span
      >
      <span class="font-medium text-neutral-950">{{
        t("shell.txs", { count: status.mempool.count }, status.mempool.count)
      }}</span>
    </span>
    <span
      v-if="price && !compact"
      class="hidden items-baseline gap-1.5 md:inline-flex"
    >
      <span
        class="font-mono text-[11px] tracking-[0.12em] text-neutral-500 uppercase"
        >BTC</span
      >
      <span class="font-medium text-neutral-950">{{ price }}</span>
    </span>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ compact?: boolean }>(), { compact: false });
const { t, locale } = useI18n();
const status = useChainStatus();
const now = useNow();

const price = computed(() => {
  const eur = status.value?.prices.EUR;
  return eur
    ? new Intl.NumberFormat(locale.value, {
        currency: "EUR",
        maximumFractionDigits: 0,
        style: "currency",
      }).format(eur)
    : "";
});
</script>
