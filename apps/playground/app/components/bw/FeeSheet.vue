<template>
  <BwSheet v-model:open="open" :title="title || t('bw.fee.title')">
    <ul class="flex flex-col gap-2">
      <li v-for="option in options" :key="option.key">
        <button
          type="button"
          class="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bw-link"
          :class="
            activeKey === option.key && !customOpen
              ? 'border-[#68bbe1] bg-[#ecf9ff]'
              : 'border-transparent bg-bw-field hover:bg-bw-light'
          "
          :aria-pressed="activeKey === option.key && !customOpen"
          @click="choose(option.key, option.rate)"
        >
          <span class="flex flex-col">
            <span class="text-[16px] font-bold">{{ option.label }}</span>
            <span class="text-[13px] text-bw-muted">{{ option.eta }}</span>
          </span>
          <span class="flex flex-col items-end">
            <span class="text-[15px] font-semibold tabular-nums">{{
              t("bw.fee.rate", { rate: option.rate })
            }}</span>
            <span class="text-[13px] text-bw-muted tabular-nums">{{
              feeLabel(option.rate)
            }}</span>
          </span>
        </button>
      </li>
      <li>
        <form
          class="flex items-center gap-3 rounded-xl border-2 px-4 py-3"
          :class="
            customOpen
              ? 'border-[#68bbe1] bg-[#ecf9ff]'
              : 'border-transparent bg-bw-field'
          "
          @submit.prevent="applyCustom"
        >
          <label :for="customId" class="text-[16px] font-bold">{{
            t("bw.fee.custom")
          }}</label>
          <input
            :id="customId"
            v-model="custom"
            inputmode="numeric"
            :placeholder="String(minimum)"
            class="h-9 min-w-0 flex-1 rounded-md border border-bw-border bg-white px-2 text-right text-[15px] tabular-nums outline-none focus:border-bw-link"
            @focus="customOpen = true"
          />
          <span class="text-[13px] text-bw-muted">sat/vB</span>
          <button
            type="submit"
            class="cursor-pointer rounded-full bg-bw-button px-3 py-1.5 text-[14px] font-semibold focus-visible:outline-2 focus-visible:outline-bw-link disabled:opacity-50"
            :disabled="!customValid"
          >
            OK
          </button>
        </form>
      </li>
    </ul>
    <p v-if="minimum > 1" class="mt-3 text-[13px] text-bw-muted">
      {{ t("bw.fee.minimum", { rate: minimum }) }}
    </p>
  </BwSheet>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    vsize: number;
    /** Replacements must beat the old rate. */
    minimum?: number;
    /** Replacements must also pay the old fee plus their own relay. */
    minFee?: number;
    title?: string;
  }>(),
  { minFee: 0, minimum: 1, title: "" }
);
const open = defineModel<boolean>("open", { required: true });
const selected = defineModel<number>("rate", { required: true });
const emit = defineEmits<{ picked: [rate: number] }>();

const { t } = useI18n();
const fees = useFees();
const { fiatOf } = useBwFormat();
const customId = useId();
const custom = ref("");
const customOpen = ref(false);
/** The tier picked; tiers often share a rate, so the rate alone is ambiguous. */
const pickedKey = ref<string | null>(null);

function eta(blocks: number): string {
  const minutes = Math.max(
    1,
    Math.round((blocks * (fees.value?.meanIntervalSec ?? 120)) / 60)
  );
  return minutes >= 60
    ? t("bw.fee.etaHours", { hours: Math.round(minutes / 60) })
    : t("bw.fee.etaMinutes", { minutes });
}

const options = computed(() => {
  const estimates = fees.value?.estimates ?? {
    high: 1,
    low: 1,
    medium: 1,
    none: 1,
  };
  const atLeast = (rate: number) => Math.max(rate, props.minimum);
  return [
    {
      eta: eta(1),
      key: "fast",
      label: t("bw.fee.fast"),
      rate: atLeast(estimates.high),
    },
    {
      eta: eta(3),
      key: "medium",
      label: t("bw.fee.medium"),
      rate: atLeast(estimates.medium),
    },
    {
      eta: eta(6),
      key: "slow",
      label: t("bw.fee.slow"),
      rate: atLeast(estimates.low),
    },
  ];
});

/** The picked tier, or the first tier at the current rate (medium first). */
const activeKey = computed(() => {
  const picked = options.value.find((option) => option.key === pickedKey.value);
  if (picked?.rate === selected.value) {
    return picked.key;
  }
  const order = ["medium", "fast", "slow"];
  return order.find((key) =>
    options.value.some(
      (option) => option.key === key && option.rate === selected.value
    )
  );
});

function feeLabel(rate: number): string {
  const total = Math.max(Math.ceil(rate * props.vsize), props.minFee);
  return `${total} sats · ${fiatOf(total)}`;
}

const customValid = computed(() => {
  const value = Number(custom.value);
  return Number.isInteger(value) && value >= props.minimum && value <= 10_000;
});

function choose(key: string, rate: number) {
  pickedKey.value = key;
  customOpen.value = false;
  selected.value = rate;
  open.value = false;
  emit("picked", rate);
}

function applyCustom() {
  if (customValid.value) {
    pickedKey.value = null;
    selected.value = Number(custom.value);
    open.value = false;
    emit("picked", selected.value);
  }
}
</script>
