<template>
  <BevolutScreen
    :title="t('bevolut.fees.title')"
    :lead="t('bevolut.fees.lead')"
    @back="pop"
  >
    <BevolutCard class="mt-6">
      <dl class="divide-y divide-white/6">
        <BevolutRow :label="t('bevolut.fees.trade')">{{
          t("bevolut.fees.tradeValue", {
            min: euros(MIN_TRADE_FEE),
            rate: percent(TRADE_FEE),
          })
        }}</BevolutRow>
        <BevolutRow :label="t('bevolut.fees.spread')">{{
          percent(SPREAD)
        }}</BevolutRow>
        <BevolutRow :label="t('bevolut.fees.withdrawal')">{{
          t("bevolut.fees.withdrawalValue", {
            amount: euros(WITHDRAWAL_SERVICE_FEE),
          })
        }}</BevolutRow>
        <BevolutRow :label="t('bevolut.fees.topUp')">{{
          t("bevolut.fees.free")
        }}</BevolutRow>
      </dl>
    </BevolutCard>
    <h2 class="mt-6 mb-2 px-1 text-[17px] font-semibold">
      {{ t("bevolut.fees.limits") }}
    </h2>
    <BevolutCard>
      <dl class="divide-y divide-white/6">
        <BevolutRow :label="t('bevolut.fees.daily')">{{
          euros(account.topUp.daily)
        }}</BevolutRow>
        <BevolutRow :label="t('bevolut.fees.checkAbove')">{{
          euros(OWNERSHIP_CHECK_ABOVE)
        }}</BevolutRow>
        <BevolutRow :label="t('bevolut.fees.most')">{{
          btc(MAX_WITHDRAWAL)
        }}</BevolutRow>
      </dl>
    </BevolutCard>
    <BevolutNotice class="mt-3">{{ t("bevolut.fees.note") }}</BevolutNotice>
  </BevolutScreen>
</template>

<script setup lang="ts">
import {
  MAX_WITHDRAWAL,
  MIN_TRADE_FEE,
  OWNERSHIP_CHECK_ABOVE,
  SPREAD,
  TRADE_FEE,
  WITHDRAWAL_SERVICE_FEE,
} from "@ipb/playground-backend/shared/bank";

import type { BevolutAccount } from "~/composables/useBevolut";

defineProps<{ account: BevolutAccount }>();
const { t } = useI18n();
const { pop } = useBevolut();
const { btc, euros, percent } = useBevolutFormat();
</script>
