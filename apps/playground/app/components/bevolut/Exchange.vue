<template>
  <form class="h-full" novalidate @submit.prevent="review">
    <BevolutScreen
      :title="t(`bevolut.exchange.${side}`)"
      :lead="
        rate
          ? t('bevolut.exchange.rate', { price: euros(Math.round(rate * 100)) })
          : t('errors.bank-no-price')
      "
      :busy="busy"
      @back="pop"
    >
      <div class="relative mt-6 flex flex-col gap-2">
        <div
          v-for="(asset, index) in assets"
          :key="asset"
          class="flex min-h-[92px] gap-3 rounded-[20px] bg-bv-card px-4 py-3.5"
        >
          <BevolutCoinIcon :asset="asset" class="size-8" />
          <div class="min-w-0 flex-1">
            <!-- The code names the unit, so bitcoin amounts go without. -->
            <div class="flex h-8 items-center justify-between gap-3">
              <p class="text-[19px] font-semibold">
                {{ asset === "eur" ? "EUR" : "BTC" }}
              </p>
              <BevolutAmountInput
                v-if="index === 0"
                ref="input"
                v-model="text"
                class="min-w-0"
                :class="text.length > 9 ? 'text-[19px]' : 'text-[22px]'"
                :unit="asset"
                :bare="asset === 'btc'"
                :label="t('bevolut.exchange.pay')"
                sign="-"
                :invalid="Boolean(problem)"
                :describedby="problemId"
              />
              <p
                v-else
                class="min-w-0 truncate font-bold tabular-nums"
                :class="[
                  quote ? '' : 'text-white/35',
                  received.length > 9 ? 'text-[19px]' : 'text-[22px]',
                ]"
              >
                {{ received }}
              </p>
            </div>
            <div
              class="mt-0.5 flex justify-between gap-3 text-[13px] text-bv-muted"
            >
              <p class="tabular-nums">
                {{ t("bevolut.exchange.balance", { amount: held(asset) }) }}
              </p>
              <button
                v-if="index === 0"
                type="button"
                class="relative cursor-pointer rounded font-semibold text-bv-link before:absolute before:-inset-x-3 before:-inset-y-2 focus-visible:outline-2 focus-visible:outline-bv-link"
                @click="all"
              >
                {{ t("bevolut.common.max") }}
              </button>
            </div>
          </div>
        </div>
        <button
          type="button"
          class="absolute top-1/2 left-1/2 grid size-10 -translate-1/2 cursor-pointer place-items-center rounded-full bg-[#3a3a3e] text-bv-link ring-4 ring-black transition-[background-color,scale] duration-150 hover:bg-[#48484c] focus-visible:outline-2 focus-visible:outline-bv-link motion-safe:active:scale-[0.92]"
          :aria-label="t('bevolut.exchange.swap')"
          @click="swap"
        >
          <BevolutIcon name="down" class="size-5" />
        </button>
      </div>
      <p
        :id="problemId"
        class="mt-3 min-h-5 text-[14px] text-pretty"
        :class="problem ? 'text-bv-down' : 'text-bv-muted'"
        aria-live="polite"
      >
        {{ problem || feeLine }}
      </p>
      <template #footer>
        <div class="flex">
          <BevolutButton type="submit" :disabled="!ready">
            {{ t("bevolut.common.continue") }}
          </BevolutButton>
        </div>
      </template>
    </BevolutScreen>
  </form>

  <BevolutSheet v-model:open="reviewing" :title="t('bevolut.exchange.review')">
    <template v-if="quote">
      <BevolutCard>
        <dl class="divide-y divide-white/6">
          <BevolutRow :label="t('bevolut.exchange.youPay')">{{
            side === "buy" ? euros(quote.cents) : btc(quote.sats)
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.exchange.youGet')">{{
            side === "buy" ? btc(quote.sats) : euros(quote.cents)
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.exchange.market')">{{
            euros(Math.round((price ?? 0) * 100))
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.exchange.ours')">{{
            euros(Math.round(quote.rate * 100))
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.exchange.fee')">{{
            euros(quote.fee)
          }}</BevolutRow>
        </dl>
      </BevolutCard>
      <p class="mt-3 px-1 text-[14px] leading-snug text-pretty text-bv-muted">
        {{ t("bevolut.exchange.cost", { amount: euros(cost) }) }}
      </p>
      <p
        v-if="failure"
        role="alert"
        class="mt-3 px-1 text-[14px] text-pretty text-bv-down"
      >
        {{ failure }}
      </p>
      <div class="mt-4 flex">
        <BevolutButton :loading="busy" :disabled="!ready" @click="confirm">
          {{ t(`bevolut.exchange.${side}`) }}
        </BevolutButton>
      </div>
    </template>
  </BevolutSheet>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import { btcToSats, satsToBtc } from "@ipb/playground-backend/shared/amount";
import {
  MIN_TRADE,
  quoteTrade,
  tradeRate,
  worthCents,
} from "@ipb/playground-backend/shared/bank";
import type { TradeSide } from "@ipb/playground-backend/shared/bank";

import type { BevolutAccount } from "~/composables/useBevolut";

const props = defineProps<{ account: BevolutAccount; side: TradeSide }>();
const { locale, t } = useI18n();
const convex = useConvexClient();
const { finish, pop, token } = useBevolut();
const { btc, euros } = useBevolutFormat();
const { price } = useBevolutDay();
const { busy, failure, run } = useBevolutAction();
const problemId = useId();

const input = useTemplateRef<{ focus: () => void }[]>("input");
const side = ref(props.side);
const text = ref("");
const reviewing = ref(false);

/** What is paid on top, what comes back below. */
const assets = computed(() =>
  side.value === "buy" ? (["eur", "btc"] as const) : (["btc", "eur"] as const)
);
/** Cents to buy with, or sats to sell. */
const amount = computed(() =>
  side.value === "buy" ? parseEuros(text.value) : btcToSats(text.value)
);
const available = computed(() =>
  side.value === "buy" ? props.account.cents : props.account.sats
);
const rate = computed(() =>
  price.value ? tradeRate(side.value, price.value) : null
);
const quote = computed(() =>
  amount.value && price.value
    ? quoteTrade(side.value, amount.value, price.value)
    : null
);
const problem = computed(() => {
  if (!amount.value || !price.value) {
    return "";
  }
  if (amount.value > available.value) {
    return t("errors.bank-funds");
  }
  return quote.value
    ? ""
    : t("bevolut.exchange.min", { amount: euros(MIN_TRADE) });
});
const ready = computed(() => Boolean(quote.value) && !problem.value);

const feeLine = computed(() =>
  quote.value
    ? t("bevolut.exchange.feeLine", { amount: euros(quote.value.fee) })
    : ""
);
const received = computed(() => {
  const { cents, sats } = quote.value ?? { cents: 0, sats: 0 };
  return side.value === "buy"
    ? btc(sats, { bare: true, signed: true })
    : euros(cents, { signed: true });
});
/** What the trade costs against the market price: fee and spread. */
const cost = computed(() => {
  if (!quote.value || !price.value) {
    return 0;
  }
  const worth = worthCents(quote.value.sats, price.value);
  return Math.abs(quote.value.cents - worth);
});

function held(asset: "eur" | "btc"): string {
  return asset === "eur" ? euros(props.account.cents) : btc(props.account.sats);
}

function all() {
  const whole =
    side.value === "buy"
      ? (props.account.cents / 100).toFixed(2)
      : satsToBtc(props.account.sats);
  text.value = locale.value === "en" ? whole : whole.replace(".", ",");
  input.value?.[0]?.focus();
}

function swap() {
  side.value = side.value === "buy" ? "sell" : "buy";
  text.value = "";
  input.value?.[0]?.focus();
}

function review() {
  if (ready.value) {
    failure.value = "";
    reviewing.value = true;
  }
}

async function confirm() {
  await run(async () => {
    if (!amount.value || !price.value) {
      return;
    }
    // The sheet can be closed and the sides swapped before the answer.
    const kind = side.value;
    const { cents, sats } = await convex.mutation(api.bank.trade, {
      amount: amount.value,
      price: price.value,
      side: kind,
      token: token.value,
    });
    reviewing.value = false;
    finish({ cents: Math.abs(cents), kind, sats: Math.abs(sats) });
  });
}

onMounted(() => input.value?.[0]?.focus());
</script>
