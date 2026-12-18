<template>
  <section
    class="rounded-lg border border-[#262626] bg-[#181818] p-4"
    :aria-labelledby="titleId"
  >
    <div class="flex items-start gap-3">
      <BlockstreamCoinIcon asset="bitcoin" class="size-9 shrink-0" />
      <div class="min-w-0 flex-1">
        <h2 :id="titleId" class="text-[15px] font-semibold">
          {{ t("blockstream.price.title") }}
        </h2>
        <p class="text-[20px] font-bold">{{ format.priceText.value }}</p>
      </div>
    </div>
    <svg
      viewBox="0 0 300 80"
      preserveAspectRatio="none"
      class="mt-3 h-20 w-full"
      role="img"
      :aria-label="t('blockstream.price.chart')"
    >
      <path v-if="area" :d="area" :fill="`url(#${titleId}-fill)`" />
      <path
        :d="line"
        fill="none"
        stroke="#00BCFF"
        stroke-width="2"
        vector-effect="non-scaling-stroke"
      />
      <defs>
        <linearGradient :id="`${titleId}-fill`" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#00BCFF" stop-opacity="0.25" />
          <stop offset="1" stop-color="#00BCFF" stop-opacity="0" />
        </linearGradient>
      </defs>
    </svg>
    <p class="mt-1 text-[12px] text-white/50">
      {{ t("blockstream.price.session") }}
    </p>
    <div
      class="mt-3 flex gap-1.5"
      role="group"
      :aria-label="t('blockstream.price.range')"
    >
      <button
        v-for="range in RANGES"
        :key="range"
        type="button"
        class="h-7 cursor-pointer rounded-full px-3 text-[12px] font-semibold opacity-40 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        :class="range === '1D' ? 'bg-[#262626] text-white' : 'text-white/70'"
        aria-disabled="true"
        :aria-description="t('blockstream.unavailable')"
        :title="t('blockstream.unavailable')"
        @click="app.toast('blockstream.unavailable')"
      >
        {{ range }}
      </button>
    </div>
    <BlockstreamButton
      class="mt-4"
      block
      size="medium"
      variant="outline"
      unavailable
    >
      {{ t("blockstream.price.buy") }}
    </BlockstreamButton>
  </section>
</template>

<script setup lang="ts">
/**
 * The Bitcoin price, with a line of what this session saw: the playground
 * keeps no price history to chart.
 */
const { t } = useI18n();
const app = useBlockstream();
const format = useBlockstreamFormat();
const titleId = useId();

const RANGES = ["1D", "1W", "1M", "1Y", "5Y"] as const;

const points = computed(() => {
  const values = app.prices.value.map((entry) => entry.value);
  if (values.length === 0) {
    return [];
  }
  const series =
    values.length === 1 ? [values[0] ?? 0, values[0] ?? 0] : values;
  const low = Math.min(...series);
  const high = Math.max(...series);
  const span = high - low || 1;
  return series.map((value, index) => ({
    x: (index / (series.length - 1)) * 300,
    // A flat price sits in the middle rather than on the floor.
    y: high === low ? 40 : 72 - ((value - low) / span) * 64,
  }));
});

const line = computed(() =>
  points.value.length > 0
    ? points.value
        .map(
          (point, index) =>
            `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`
        )
        .join("")
    : "M0 40L300 40"
);
const area = computed(() =>
  points.value.length > 0 ? `${line.value}L300 80L0 80Z` : ""
);
</script>
