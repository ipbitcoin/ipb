<template>
  <form class="h-full" novalidate @submit.prevent="next">
    <BevolutScreen
      :title="
        t('bevolut.send.to', {
          name: transfer.label ?? shortHash(transfer.address, 6),
        })
      "
      :lead="transfer.label ? shortHash(transfer.address) : ''"
      centered
      @back="pop"
    >
      <div class="flex flex-col items-center pt-6 text-center">
        <BevolutAmountInput
          ref="input"
          v-model="text"
          class="leading-[1.2] tracking-[-0.03em]"
          :class="text.length > 7 ? 'text-[32px]' : 'text-[42px]'"
          :unit="unit"
          :label="t('bevolut.send.amount')"
          :invalid="Boolean(problem)"
          :describedby="problemId"
        />
        <button
          type="button"
          class="relative mt-1 flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[14px] text-bv-muted before:absolute before:-inset-y-1.5 before:inset-x-0 transition-colors duration-100 hover:bg-white/6 hover:text-white focus-visible:outline-2 focus-visible:outline-bv-link"
          :aria-label="t('bevolut.send.switchUnit')"
          @click="switchUnit"
        >
          <BevolutIcon name="exchange" class="size-4" />
          {{ other }}
        </button>
        <div class="mt-3 flex items-center gap-2">
          <span
            class="flex h-10 items-center gap-2 rounded-full bg-white/14 pr-4 pl-2 text-[14px]"
          >
            <BevolutCoinIcon asset="btc" class="size-6" />
            {{ mask(btc(account.sats)) }}
          </span>
          <button
            v-if="most > 0"
            type="button"
            class="relative h-10 cursor-pointer rounded-full bg-white/14 px-4 text-[14px] transition-colors duration-150 before:absolute before:-inset-0.5 hover:bg-white/22 active:bg-white/28 focus-visible:outline-2 focus-visible:outline-bv-link"
            @click="all"
          >
            {{ t("bevolut.common.max") }}
          </button>
        </div>
      </div>
      <p
        :id="problemId"
        class="mt-5 min-h-5 text-center text-[14px] text-pretty text-bv-down"
        aria-live="polite"
      >
        {{ problem }}
      </p>
      <BevolutCard v-if="fees" class="mt-3">
        <dl class="divide-y divide-white/6">
          <BevolutRow :label="t('bevolut.send.network')">{{
            euros(worthCents(fees.network, price ?? 0))
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.send.service')">{{
            euros(worthCents(fees.service, price ?? 0))
          }}</BevolutRow>
        </dl>
      </BevolutCard>
      <template #footer>
        <div class="flex">
          <BevolutButton type="submit" :disabled="!ready">
            {{ t("bevolut.common.continue") }}
          </BevolutButton>
        </div>
      </template>
    </BevolutScreen>
  </form>
</template>

<script setup lang="ts">
import { btcToSats, satsToBtc } from "@ipb/playground-backend/shared/amount";
import {
  MAX_WITHDRAWAL,
  MIN_WITHDRAWAL,
  needsOwnershipCheck,
  worthCents,
} from "@ipb/playground-backend/shared/bank";
import { SATS_PER_BTC } from "@ipb/playground-backend/shared/policy";

import type { BevolutAccount, BevolutTransfer } from "~/composables/useBevolut";

const props = defineProps<{
  account: BevolutAccount;
  transfer: BevolutTransfer;
}>();
const { locale, t } = useI18n();
const { place, pop, push } = useBevolut();
const { btc, euros, mask } = useBevolutFormat();
const { price } = useBevolutDay();
const fees = useBevolutFees(() => props.transfer.address);
const problemId = useId();

function typed(value: string): string {
  return locale.value === "en" ? value : value.replace(".", ",");
}

const input = useTemplateRef("input");
const here = place();
const unit = ref(here.unit);
const text = ref(
  here.text ||
    (props.transfer.asked ? typed(satsToBtc(props.transfer.asked)) : "")
);
watch([text, unit], () => {
  here.text = text.value;
  here.unit = unit.value;
});
const sats = computed(() => {
  if (unit.value === "btc") {
    return btcToSats(text.value);
  }
  const cents = parseEuros(text.value);
  return cents !== null && price.value
    ? Math.round((cents / 100 / price.value) * SATS_PER_BTC)
    : null;
});
/** The amount in the unit that isn't being typed. */
const other = computed(() =>
  unit.value === "btc"
    ? euros(worthCents(sats.value ?? 0, price.value ?? 0))
    : btc(sats.value ?? 0)
);
/** The most the balance pays for, fees included. */
const most = computed(() =>
  Math.max(
    0,
    Math.min(MAX_WITHDRAWAL, props.account.sats - (fees.value?.total ?? 0))
  )
);

const problem = computed(() => {
  if (!sats.value) {
    return "";
  }
  if (sats.value < MIN_WITHDRAWAL) {
    return t("bevolut.send.min", { amount: btc(MIN_WITHDRAWAL) });
  }
  if (sats.value > MAX_WITHDRAWAL) {
    return t("bevolut.send.most", { amount: btc(MAX_WITHDRAWAL) });
  }
  return sats.value > most.value ? t("bevolut.send.funds") : "";
});
const ready = computed(
  () => Boolean(sats.value) && Boolean(fees.value) && !problem.value
);

function all() {
  unit.value = "btc";
  text.value = typed(satsToBtc(most.value));
  input.value?.focus();
}

function switchUnit() {
  const amount = sats.value;
  unit.value = unit.value === "btc" ? "eur" : "btc";
  if (!amount) {
    text.value = "";
  } else if (unit.value === "btc") {
    text.value = typed(satsToBtc(amount));
  } else {
    text.value = typed((worthCents(amount, price.value ?? 0) / 100).toFixed(2));
  }
  input.value?.focus();
}

function next() {
  if (!ready.value || !sats.value) {
    return;
  }
  const { address, app, label } = props.transfer;
  const transfer = { address, app, label, sats: sats.value };
  const checked = props.account.verified.includes(transfer.address);
  push({
    name:
      needsOwnershipCheck(transfer.sats, price.value ?? 0) && !checked
        ? "check"
        : "review",
    transfer,
  });
}

onMounted(() => input.value?.focus());
</script>
