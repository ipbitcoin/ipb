<template>
  <div class="flex h-full flex-col pt-(--bv-top)">
    <header class="flex h-14 shrink-0 items-center gap-3 px-4">
      <BevolutRoundButton
        icon="back"
        :label="t('bevolut.common.back')"
        @click="pop"
      />
    </header>
    <div class="min-h-0 flex-1 overflow-y-auto pb-6">
      <div class="flex items-start gap-3 px-4 pt-2">
        <div class="min-w-0 flex-1">
          <h1
            tabindex="-1"
            class="text-[16px] font-medium text-bv-muted outline-none"
          >
            Bitcoin · BTC
          </h1>
          <p
            class="mt-0.5 text-[34px] leading-tight font-bold tracking-[-0.02em] tabular-nums"
          >
            {{ price(shownPrice) }}
          </p>
          <p
            class="mt-0.5 flex h-5 items-center gap-2 text-[14px] tabular-nums"
          >
            <BevolutChange v-if="ratio !== null" :ratio="ratio" />
            <span class="text-bv-muted">{{ moment }}</span>
          </p>
        </div>
        <BevolutCoinIcon asset="btc" class="size-12" />
      </div>

      <BevolutPriceLine
        v-model:picked="picked"
        class="mt-5 h-[200px]"
        :points="points"
        :colour="ratio !== null && ratio < 0 ? '#ff6b78' : '#2fc08f'"
        follows
        role="img"
        :aria-label="t('bevolut.asset.chart')"
      />

      <div
        role="group"
        class="mx-4 mt-4 grid grid-cols-4 rounded-full bg-bv-card p-1"
        :aria-label="t('bevolut.asset.range')"
      >
        <button
          v-for="entry in RANGES"
          :key="entry"
          type="button"
          class="h-8 cursor-pointer rounded-full text-[14px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-bv-link"
          :class="
            range === entry
              ? 'bg-[#48484b] text-white'
              : 'text-bv-muted hover:text-white'
          "
          :aria-pressed="range === entry"
          @click="range = entry"
        >
          {{ t(`bevolut.asset.ranges.${entry}`) }}
        </button>
      </div>

      <div class="mt-6 flex flex-col gap-3 px-4">
        <BevolutCard>
          <BevolutHolding
            asset="btc"
            :title="t('bevolut.asset.holding')"
            :hint="hidden ? 'BTC' : btc(account.sats)"
            :value="hidden ? '••••' : euros(worthCents(account.sats, now ?? 0))"
            @click="push({ name: 'transactions' })"
          />
        </BevolutCard>
        <BevolutNotice icon="info">{{ t("bevolut.asset.risk") }}</BevolutNotice>
      </div>
    </div>
    <footer
      class="flex shrink-0 gap-2.5 px-4 pt-3 pb-[calc(var(--phone-bottom,0px)+16px)]"
    >
      <BevolutButton
        variant="grey"
        :disabled="account.sats === 0"
        @click="push({ name: 'exchange', side: 'sell' })"
      >
        {{ t("bevolut.asset.sell") }}
      </BevolutButton>
      <BevolutButton
        variant="white"
        @click="push({ name: 'exchange', side: 'buy' })"
      >
        {{ t("bevolut.asset.buy") }}
      </BevolutButton>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import { worthCents } from "@ipb/playground-backend/shared/bank";

import type { BevolutAccount } from "~/composables/useBevolut";

defineProps<{ account: BevolutAccount }>();
const { t } = useI18n();
const { pop, push } = useBevolut();
const { btc, day, euros, price, when } = useBevolutFormat();
const { price: now } = useBevolutDay();
const store = usePlaygroundStore();
const hidden = computed(() => store.value.bevolut.hideBalance);

const RANGES = ["1D", "1W", "1M", "1Y"] as const;
const range = ref<(typeof RANGES)[number]>("1D");
const { data: chart } = useLiveQuery(api.price.chart, () => ({
  range: range.value,
}));
/** The closing prices, up to the price now. */
const points = computed(() => {
  const past = chart.value?.points ?? [];
  return now.value === null ? past : [...past, now.value];
});

const picked = ref<number | null>(null);
watch(range, () => {
  picked.value = null;
});
const shownPrice = computed(() =>
  picked.value === null ? now.value : (points.value[picked.value] ?? null)
);
const ratio = computed(() => {
  const first = points.value[0];
  return first && shownPrice.value ? shownPrice.value / first - 1 : null;
});
/** When the picked price was, or the range the change covers. */
const moment = computed(() => {
  const { start, step } = chart.value ?? { start: 0, step: 0 };
  if (picked.value === null || picked.value >= points.value.length - 1) {
    return t(`bevolut.asset.past.${range.value}`);
  }
  const time = start + picked.value * step;
  return step < 86_400_000 ? when(time) : day(time);
});
</script>
