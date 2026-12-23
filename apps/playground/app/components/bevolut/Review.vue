<template>
  <BevolutScreen :title="t('bevolut.review.title')" :busy="busy" @back="pop">
    <div class="flex flex-col items-center pt-6 text-center">
      <BevolutCoinIcon asset="btc" class="size-14" />
      <p
        class="mt-4 text-[32px] leading-tight font-bold tracking-[-0.02em] [word-spacing:0.08em]"
      >
        {{ btc(sats) }}
      </p>
      <p class="text-[15px] text-bv-muted">
        {{ euros(worth(sats)) }}
      </p>
    </div>
    <BevolutCard class="mt-6">
      <dl class="divide-y divide-white/6">
        <BevolutRow :label="t('bevolut.review.to')">
          <span v-if="transfer.label" class="line-clamp-2">{{
            transfer.label
          }}</span>
          {{ transfer.address }}
        </BevolutRow>
        <template v-if="fees">
          <BevolutRow
            :label="t('bevolut.send.network')"
            :also="btc(fees.network)"
            >{{ euros(worth(fees.network)) }}</BevolutRow
          >
          <BevolutRow
            :label="t('bevolut.send.service')"
            :also="btc(fees.service)"
            >{{ euros(worth(fees.service)) }}</BevolutRow
          >
          <BevolutRow
            :label="t('bevolut.review.total')"
            :also="euros(worth(sats + fees.total))"
            >{{ btc(sats + fees.total) }}</BevolutRow
          >
        </template>
      </dl>
    </BevolutCard>
    <BevolutNotice class="mt-3" icon="warning">{{
      t("bevolut.review.final")
    }}</BevolutNotice>
    <template #footer>
      <p
        v-if="failure"
        role="alert"
        class="text-center text-[14px] text-pretty text-bv-down"
      >
        {{ failure }}
      </p>
      <div class="flex">
        <BevolutButton :loading="busy" :disabled="!fees" @click="send">
          {{ t("bevolut.review.action") }}
        </BevolutButton>
      </div>
    </template>
  </BevolutScreen>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import { worthCents } from "@ipb/playground-backend/shared/bank";

import type { BevolutAccount, BevolutTransfer } from "~/composables/useBevolut";

const props = defineProps<{
  account: BevolutAccount;
  transfer: BevolutTransfer;
}>();
const { t } = useI18n();
const convex = useConvexClient();
const { finish, pop, token } = useBevolut();
const { btc, euros } = useBevolutFormat();
const { price } = useBevolutDay();
const { busy, failure, run } = useBevolutAction();
const fees = useBevolutFees(() => props.transfer.address);
const sats = computed(() => props.transfer.sats ?? 0);

function worth(amount: number): number {
  return worthCents(amount, price.value ?? 0);
}

async function send() {
  await run(async () => {
    if (!fees.value) {
      return;
    }
    const { txid } = await convex.mutation(api.bank.withdraw, {
      address: props.transfer.address,
      maxFee: fees.value.total,
      sats: sats.value,
      token: token.value,
    });
    finish({ kind: "withdrawal", sats: sats.value, txid });
  });
}
</script>
