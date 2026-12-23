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
          class="rounded-2xl bg-bv-card px-4 py-[19px]"
        >
          <!-- The code names the unit, so bitcoin amounts go without. -->
          <div class="flex h-6 items-center gap-2">
            <BevolutCoinIcon :asset="asset" class="size-6" />
            <p class="mr-auto pr-1 text-[16px] font-medium">
              {{ asset === "eur" ? "EUR" : "BTC" }}
            </p>
            <BevolutAmountInput
              v-if="index === 0"
              ref="input"
              v-model="text"
              class="min-w-0 text-[20px] tracking-[-0.01em]"
              :unit="asset"
              :bare="asset === 'btc'"
              :label="t('bevolut.exchange.pay')"
              sign="-"
              :invalid="Boolean(problem)"
              :describedby="problemId"
            />
            <p
              v-else
              class="min-w-0 truncate text-[20px] font-bold tracking-[-0.01em]"
              :class="quote ? '' : 'text-white/55'"
            >
              {{ received }}
            </p>
          </div>
          <div
            class="mt-1 flex justify-between gap-3 text-[13px] leading-4 text-bv-muted"
          >
            <p>
              {{ t("bevolut.exchange.balance", { amount: held(asset) }) }}
            </p>
            <button
              v-if="index === 0 && available > 0"
              type="button"
              class="relative cursor-pointer rounded text-bv-link before:absolute before:-inset-x-4 before:-top-2 before:-bottom-5 focus-visible:outline-2 focus-visible:outline-bv-link"
              @click="all"
            >
              {{ t("bevolut.common.max") }}
            </button>
          </div>
        </div>
        <button
          type="button"
          class="absolute top-1/2 left-1/2 grid size-8 -translate-1/2 cursor-pointer place-items-center rounded-full bg-[#4a4a4d] text-bv-link transition-[background-color,scale] duration-150 before:absolute before:-inset-1.5 hover:bg-[#58585c] focus-visible:outline-2 focus-visible:outline-bv-link motion-safe:active:scale-[0.92]"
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
          <BevolutRow
            v-if="side === 'buy'"
            :label="t('bevolut.exchange.youPay')"
            >{{ euros(quote.cents) }}</BevolutRow
          >
          <BevolutRow v-else :label="t('bevolut.exchange.youSell')">{{
            btc(quote.sats)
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
        </dl>
      </BevolutCard>
      <!-- Adding up to what the market price would have saved. -->
      <BevolutCard class="mt-3">
        <dl class="divide-y divide-white/6">
          <BevolutRow
            :label="t('bevolut.exchange.spread', { rate: percent(SPREAD) })"
            >{{ euros(cost - quote.fee) }}</BevolutRow
          >
          <BevolutRow :label="t('bevolut.exchange.fee')">{{
            euros(quote.fee)
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.exchange.cost')">{{
            euros(cost)
          }}</BevolutRow>
        </dl>
      </BevolutCard>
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
  SPREAD,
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
const { btc, euros, mask, percent } = useBevolutFormat();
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
  return mask(
    asset === "eur" ? euros(props.account.cents) : btc(props.account.sats)
  );
}

function all() {
  const whole =
    side.value === "buy"
      ? (props.account.cents / 100).toFixed(2)
      : satsToBtc(props.account.sats);
  text.value = locale.value === "en" ? whole : whole.replace(".", ",");
  input.value?.[0]?.focus();
}

async function swap() {
  side.value = side.value === "buy" ? "sell" : "buy";
  text.value = "";
  // The field moves to the other currency's card.
  await nextTick();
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
