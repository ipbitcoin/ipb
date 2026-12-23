<template>
  <form class="h-full" novalidate @submit.prevent="add">
    <BevolutScreen
      :title="t('bevolut.topUp.title')"
      :busy="busy"
      closes
      centered
      @back="pop"
    >
      <div class="flex flex-col items-center pt-6 text-center">
        <BevolutAmountInput
          ref="input"
          v-model="text"
          class="text-[42px] leading-[1.2] tracking-[-0.03em]"
          unit="eur"
          :label="t('bevolut.topUp.amount')"
          :invalid="Boolean(problem)"
          :describedby="problemId"
        />
        <p
          :id="problemId"
          class="mt-1 min-h-5 text-[14px] text-pretty"
          :class="problem || failure ? 'text-bv-down' : 'text-bv-muted'"
          aria-live="polite"
        >
          {{ problem || failure || t("bevolut.topUp.free") }}
        </p>
        <span
          class="mt-4 flex h-10 items-center gap-2 rounded-full bg-white/14 pr-4 pl-2 text-[14px]"
        >
          <BevolutCoinIcon asset="eur" class="size-6" />
          {{ t("bevolut.home.personal") }} · {{ mask(euros(account.cents)) }}
        </span>
        <div class="mt-8 flex gap-2">
          <button
            v-for="preset in PRESETS"
            :key="preset"
            type="button"
            :disabled="preset * 100 > left"
            class="h-11 cursor-pointer rounded-full bg-bv-card px-4 text-[15px] transition-[background-color,scale] duration-150 hover:bg-bv-raised disabled:cursor-default disabled:bg-bv-card disabled:text-white/40 focus-visible:outline-2 focus-visible:outline-bv-link motion-safe:active:scale-[0.96]"
            @click="text = String(preset)"
          >
            {{ euros(preset * 100) }}
          </button>
        </div>
      </div>
      <template #footer>
        <p class="text-center text-[14px] text-pretty text-bv-muted">
          {{ allowance }}
        </p>
        <div class="flex">
          <BevolutButton type="submit" :loading="busy" :disabled="!ready">
            {{ t("bevolut.topUp.action") }}
          </BevolutButton>
        </div>
      </template>
    </BevolutScreen>
  </form>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import {
  MIN_TOP_UP,
  TOP_UP_DAY_MS,
  topUpLeft,
} from "@ipb/playground-backend/shared/bank";

import type { BevolutAccount } from "~/composables/useBevolut";

const props = defineProps<{ account: BevolutAccount }>();
const { t } = useI18n();
const convex = useConvexClient();
const now = useNow();
const { finish, pop, token } = useBevolut();
const { clock, euros, mask } = useBevolutFormat();
const { busy, failure, run } = useBevolutAction();
const problemId = useId();

/** Euros, one tap away. */
const PRESETS = [100, 500, 1000];

const text = ref("");
const cents = computed(() => parseEuros(text.value));
const left = computed(() => topUpLeft(props.account.topUp, now.value));
const allowance = computed(() =>
  left.value > 0
    ? t("bevolut.topUp.left", { amount: euros(left.value) })
    : t("bevolut.topUp.limit", {
        time: clock(props.account.topUp.since + TOP_UP_DAY_MS),
      })
);
const problem = computed(() => {
  if (!cents.value) {
    return "";
  }
  if (cents.value > left.value) {
    return t("bevolut.topUp.tooMuch");
  }
  return cents.value < MIN_TOP_UP
    ? t("bevolut.topUp.min", { amount: euros(MIN_TOP_UP) })
    : "";
});
const ready = computed(() => Boolean(cents.value) && !problem.value);

async function add() {
  const amount = cents.value;
  if (!amount || !ready.value) {
    return;
  }
  await run(async () => {
    await convex.mutation(api.bank.topUp, {
      cents: amount,
      token: token.value,
    });
    finish({ cents: amount, kind: "topUp" });
  });
}

const input = useTemplateRef("input");
onMounted(() => input.value?.focus());
</script>
