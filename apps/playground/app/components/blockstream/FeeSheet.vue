<template>
  <BlockstreamSheet v-model:open="open" :title="t('blockstream.fee.title')">
    <fieldset>
      <legend class="sr-only">{{ t("blockstream.fee.title") }}</legend>
      <div class="flex flex-col gap-2">
        <label
          v-for="option in options"
          :key="option.speed"
          class="flex items-center gap-3 rounded-lg border px-4 py-3 transition-colors duration-100 has-focus-visible:outline-2 has-focus-visible:outline-[#4FD1FF]"
          :class="[
            speed === option.speed
              ? 'border-[#00BCFF] bg-[#00BCFF]/8'
              : 'border-[#404040]',
            option.blocked
              ? 'cursor-not-allowed opacity-45'
              : 'cursor-pointer hover:bg-white/5',
          ]"
        >
          <input
            v-model="speed"
            type="radio"
            class="sr-only"
            :name="groupId"
            :value="option.speed"
            :disabled="option.blocked"
            :data-autofocus="speed === option.speed ? '' : undefined"
          />
          <span class="min-w-0 flex-1">
            <span class="block text-[15px] font-semibold">{{
              option.label
            }}</span>
            <span class="block text-[12px] text-white/60">
              {{ option.blocked ? t("blockstream.fee.notEnough") : option.eta }}
            </span>
          </span>
          <span class="shrink-0 text-right">
            <span class="block text-[14px] font-semibold">{{
              format.feeRate(option.rate)
            }}</span>
            <span
              v-if="option.fee !== null"
              class="block text-[12px] text-white/60"
            >
              {{ format.amount(option.fee, { always: true }) }}
            </span>
          </span>
        </label>
      </div>
    </fieldset>

    <div v-if="speed === 'custom'" class="mt-3">
      <label :for="customId" class="text-[13px] font-semibold text-white/70">
        {{ t("blockstream.fee.customLabel") }}
      </label>
      <input
        :id="customId"
        v-model.number="custom"
        type="number"
        :min="minimum"
        step="0.1"
        inputmode="decimal"
        class="mt-2 h-11 w-full rounded-lg border border-[#404040] bg-[#181818] px-4 text-[15px] font-semibold text-white outline-none focus:border-[#00BCFF]"
      />
      <p
        v-if="custom < minimum"
        class="mt-1 text-[12px] text-[#FF6467]"
        role="alert"
      >
        {{ t("blockstream.fee.atLeast", { rate: format.feeRate(minimum) }) }}
      </p>
    </div>

    <BlockstreamButton class="mt-5" block :disabled="!valid" @click="done">
      {{ t("blockstream.common.done") }}
    </BlockstreamButton>
  </BlockstreamSheet>
</template>

<script setup lang="ts">
import { FEE_BLOCKS } from "~/composables/useBlockstreamSend";
import type { FeeSpeed } from "~/composables/useBlockstreamSend";
import type { Plan, PlanError } from "~/utils/wallet";

/**
 * Change speed: the network fee tiers with their time and cost. A tier
 * the coins cannot pay for is shown but cannot be picked.
 */
const props = withDefaults(
  defineProps<{
    planAt: (rate: number) => Plan | PlanError | null;
    /** A replacement must pay more than the transaction it replaces. */
    minimum?: number;
  }>(),
  { minimum: 1 }
);
const open = defineModel<boolean>("open", { required: true });
const speed = defineModel<FeeSpeed>("speed", { required: true });
const custom = defineModel<number>("custom", { required: true });
const emit = defineEmits<{ done: [] }>();

const { t } = useI18n();
const fees = useFees();
const format = useBlockstreamFormat();
const layout = useBlockstreamLayout();
const groupId = useId();
const customId = useId();

function eta(blocks: number): string {
  const minutes = Math.max(
    1,
    Math.round((blocks * (fees.value?.meanIntervalSec ?? 120)) / 60)
  );
  return minutes >= 60
    ? t("blockstream.fee.hours", { count: Math.round(minutes / 60) })
    : t("blockstream.fee.minutes", { count: minutes });
}

const LABELS = {
  desktop: { custom: "custom", high: "fast", low: "slow", medium: "medium" },
  mobile: { custom: "custom", high: "high", low: "low", medium: "medium" },
} as const;

const options = computed(() => {
  const estimates = fees.value?.estimates;
  const speeds = ["high", "medium", "low", "custom"] as const;
  return speeds.map((entry) => {
    const rate = Math.max(
      props.minimum,
      entry === "custom"
        ? custom.value || props.minimum
        : (estimates?.[entry] ?? 1)
    );
    const plan = props.planAt(rate);
    const fee = plan && typeof plan !== "string" ? plan.fee : null;
    return {
      blocked: plan === "insufficient",
      eta:
        entry === "custom"
          ? t("blockstream.fee.customBody")
          : eta(FEE_BLOCKS[entry]),
      fee,
      label: t(`blockstream.fee.${LABELS[layout.value][entry]}`),
      rate,
      speed: entry,
    };
  });
});

const valid = computed(() => {
  const chosen = options.value.find((option) => option.speed === speed.value);
  return Boolean(
    chosen &&
    !chosen.blocked &&
    (speed.value !== "custom" || custom.value >= props.minimum)
  );
});

function done() {
  if (!valid.value) {
    return;
  }
  open.value = false;
  emit("done");
}
</script>
