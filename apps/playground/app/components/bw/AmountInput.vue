<template>
  <div class="flex flex-col items-center gap-1.5 px-4 py-6">
    <div class="flex max-w-full items-baseline justify-center gap-2">
      <label :for="id" class="sr-only">{{ t("bw.send.amount") }}</label>
      <input
        :id="id"
        v-model="text"
        :disabled="max"
        inputmode="decimal"
        autocomplete="off"
        :placeholder="max ? t('bw.send.max') : '0'"
        class="w-full max-w-[260px] min-w-[3ch] bg-transparent text-right text-[36px] font-bold text-bw-navy tabular-nums outline-none placeholder:text-bw-navy disabled:placeholder:text-bw-navy"
        :style="{ width: `${Math.max(text.length, max ? 4 : 1) + 1}ch` }"
        @input="parse"
      />
      <button
        type="button"
        class="cursor-pointer rounded-md px-1 text-[16px] font-semibold text-bw-navy focus-visible:outline-2 focus-visible:outline-bw-link"
        :aria-label="t('bw.send.changeUnit', { unit: unitLabel })"
        @click="cycleUnit"
      >
        {{ unitLabel }}
      </button>
    </div>
    <p class="text-[14px] text-bw-gray tabular-nums">{{ secondary }}</p>
  </div>
</template>

<script setup lang="ts">
import { btcToSats, satsToBtc } from "@ipb/playground-backend/shared/amount";

import type { BalanceUnit } from "~/composables/usePlaygroundStore";

const props = withDefaults(defineProps<{ max?: boolean }>(), { max: false });
const value = defineModel<number | null>({ required: true });

const { t } = useI18n();
const store = usePlaygroundStore();
const { price, fiatOf } = useBwFormat();
const id = useId();

const unit = ref<BalanceUnit>(store.value.bluewallet.unit);

const unitLabel = computed(() => {
  if (unit.value === "sats") {
    return "sats";
  }
  return unit.value === "fiat" ? store.value.bluewallet.currency : "BTC";
});

function display(sats: number): string {
  if (unit.value === "sats") {
    return String(sats);
  }
  if (unit.value === "fiat") {
    return price.value ? ((sats / 100_000_000) * price.value).toFixed(2) : "";
  }
  return satsToBtc(sats);
}

const text = ref(value.value ? display(value.value) : "");

function parse() {
  const raw = text.value.trim().replace(",", ".");
  if (raw === "") {
    value.value = null;
    return;
  }
  if (unit.value === "sats") {
    value.value = /^\d+$/.test(raw) ? Number(raw) : null;
  } else if (unit.value === "fiat") {
    const amount = Number(raw);
    value.value =
      Number.isFinite(amount) && price.value
        ? Math.round((amount / price.value) * 100_000_000)
        : null;
  } else {
    value.value = btcToSats(raw);
  }
}

function cycleUnit() {
  const order: BalanceUnit[] = price.value
    ? ["btc", "sats", "fiat"]
    : ["btc", "sats"];
  unit.value = order[(order.indexOf(unit.value) + 1) % order.length] ?? "btc";
  text.value = value.value ? display(value.value) : "";
}

// A request (BIP21) or "max" can set the amount from outside.
watch(value, (sats) => {
  if (sats !== null && document.activeElement?.id !== id) {
    text.value = display(sats);
  }
});

const secondary = computed(() => {
  if (props.max || value.value === null) {
    return unit.value === "fiat" ? "0 BTC" : fiatOf(0);
  }
  return unit.value === "fiat"
    ? `${formatBtc(value.value)} BTC`
    : fiatOf(value.value);
});
</script>
