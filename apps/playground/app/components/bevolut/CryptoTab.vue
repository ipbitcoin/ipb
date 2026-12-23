<template>
  <div class="flex flex-col items-center pt-7 text-center">
    <p class="text-[14px] font-medium text-white/85">
      {{ t("bevolut.crypto.risk") }}
    </p>
    <BevolutMoney
      :cents="cents"
      :hidden="hidden"
      class="mt-1 text-[48px] leading-none"
    />
    <p
      class="mt-2.5 flex h-5 items-center gap-2 text-[14px] font-medium tabular-nums"
    >
      <template v-if="change && account.sats > 0 && !hidden">
        {{ euros(worthCents(account.sats, change.euros), { signed: true }) }}
        <BevolutChange :ratio="change.ratio" plain />
      </template>
    </p>
  </div>
  <BevolutPriceLine
    class="-mx-4 mt-4 h-[74px]"
    :points="chart?.points ?? []"
    colour="white"
  />

  <BevolutActions class="mt-5" :actions="actions" />

  <div class="mt-7 flex flex-col gap-3">
    <BevolutFrozen v-if="account.frozen" />

    <BevolutCard>
      <BevolutHolding
        asset="btc"
        title="Bitcoin"
        :hint="
          hidden
            ? price(rate)
            : `${btc(account.sats, { short: true })} · ${price(rate)}`
        "
        :value="hidden ? '••••' : euros(cents)"
        @click="push({ name: 'asset' })"
      >
        <BevolutChange v-if="change" :ratio="change.ratio" />
      </BevolutHolding>
      <p
        v-if="account.pendingSats > 0"
        class="flex items-center gap-2 border-t border-white/6 px-4 py-3 text-[14px] text-bv-muted"
      >
        <BevolutIcon name="clock" class="size-[18px] shrink-0" />
        {{ t("bevolut.crypto.pending", { amount: btc(account.pendingSats) }) }}
      </p>
    </BevolutCard>

    <BevolutCard class="p-4">
      <h2 class="text-[17px] leading-snug font-semibold text-balance">
        {{ t("bevolut.keys.title") }}
      </h2>
      <p class="mt-1 text-[14px] leading-snug text-pretty text-bv-muted">
        {{ t("bevolut.keys.text") }}
      </p>
      <div class="mt-3.5 flex">
        <BevolutButton variant="grey" @click="push({ name: 'send' })">
          {{ t("bevolut.keys.action") }}
        </BevolutButton>
      </div>
    </BevolutCard>
  </div>

  <BevolutSheet v-model:open="moreOpen" :title="t('bevolut.home.more')">
    <BevolutCard>
      <BevolutMenuRow
        icon="clock"
        :title="t('bevolut.transactions.title')"
        @click="choose(() => push({ name: 'transactions' }))"
      />
      <BevolutMenuRow
        icon="percent"
        :title="t('bevolut.fees.title')"
        @click="choose(() => push({ name: 'fees' }))"
      />
    </BevolutCard>
  </BevolutSheet>
</template>

<script setup lang="ts">
import { worthCents } from "@ipb/playground-backend/shared/bank";

import type { BevolutAccount } from "~/composables/useBevolut";
import type { BevolutIcon } from "~/utils/bevolut";

const props = defineProps<{ account: BevolutAccount }>();
const { t } = useI18n();
const { push } = useBevolut();
const { btc, euros, price } = useBevolutFormat();
const { change, chart, price: rate } = useBevolutDay();
const store = usePlaygroundStore();
const hidden = computed(() => store.value.bevolut.hideBalance);
const cents = computed(() => worthCents(props.account.sats, rate.value ?? 0));

const moreOpen = ref(false);
function choose(go: () => void) {
  moreOpen.value = false;
  go();
}

const actions = computed<
  { icon: BevolutIcon; label: string; run: () => void }[]
>(() => [
  {
    icon: "invest",
    label: t("bevolut.crypto.trade"),
    run: () => push({ name: "exchange", side: "buy" }),
  },
  {
    icon: "back",
    label: t("bevolut.crypto.receive"),
    run: () => push({ name: "receive" }),
  },
  {
    icon: "send",
    label: t("bevolut.crypto.send"),
    run: () => push({ name: "send" }),
  },
  {
    icon: "more",
    label: t("bevolut.home.more"),
    run: () => {
      moreOpen.value = true;
    },
  },
]);
</script>
