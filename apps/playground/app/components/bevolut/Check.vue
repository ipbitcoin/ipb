<template>
  <BevolutScreen
    :title="t('bevolut.check.title')"
    :lead="t('bevolut.check.lead', { amount: euros(OWNERSHIP_CHECK_ABOVE) })"
    @back="pop"
  >
    <template v-if="check">
      <BevolutQr
        class="mx-auto mt-5"
        :text="request"
        :label="t('bevolut.check.qr')"
      />
      <BevolutCard class="mt-5 divide-y divide-white/6">
        <BevolutCopyRow
          :label="t('bevolut.check.amount')"
          :value="satsToBtc(check.sats)"
          :shown="btc(check.sats)"
        />
        <BevolutCopyRow
          :label="t('bevolut.check.to')"
          :value="account.address"
        />
        <dl>
          <BevolutRow :label="t('bevolut.check.from')">{{
            transfer.label ?? shortHash(transfer.address, 6)
          }}</BevolutRow>
        </dl>
      </BevolutCard>
      <BevolutNotice class="mt-3" icon="shield">{{
        t("bevolut.check.note")
      }}</BevolutNotice>
    </template>
    <p
      v-if="failure"
      role="alert"
      class="mt-4 text-[14px] text-pretty text-bv-down"
    >
      {{ failure }}
    </p>
    <template #footer>
      <div v-if="failure && !check" class="flex">
        <BevolutButton :loading="busy" @click="start">
          {{ t("bevolut.intro.retry") }}
        </BevolutButton>
      </div>
      <p
        v-else
        class="flex items-center justify-center gap-2.5 text-[15px] text-white/80"
        role="status"
      >
        <span
          aria-hidden="true"
          class="size-4 animate-spin rounded-full border-2 border-bv-link border-r-transparent"
        />
        {{ check ? t("bevolut.check.waiting") : t("bevolut.common.loading") }}
      </p>
    </template>
  </BevolutScreen>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";
import { satsToBtc } from "@ipb/playground-backend/shared/amount";
import { OWNERSHIP_CHECK_ABOVE } from "@ipb/playground-backend/shared/bank";
import { buildPaymentUri } from "@ipb/playground-backend/shared/bip21";

import type { BevolutAccount, BevolutTransfer } from "~/composables/useBevolut";

/** Proving a wallet is one's own, by paying a small amount out of it. */
const props = defineProps<{
  account: BevolutAccount;
  transfer: BevolutTransfer;
}>();
const { t } = useI18n();
const convex = useConvexClient();
const { pop, replace, say, token } = useBevolut();
const { btc, euros } = useBevolutFormat();
const { busy, failure, run } = useBevolutAction();

const check = computed(() =>
  props.account.check?.address === props.transfer.address
    ? props.account.check
    : null
);
const request = computed(() =>
  buildPaymentUri(props.account.address, { amount: check.value?.sats })
);
useShownQr(() =>
  check.value
    ? {
        app: "bevolut",
        label: t("bevolut.check.qr"),
        parts: [request.value],
      }
    : null
);

async function start() {
  await run(async () => {
    await convex.mutation(api.bank.startCheck, {
      address: props.transfer.address,
      token: token.value,
    });
  });
}
onMounted(start);

watch(
  () => props.account.verified.includes(props.transfer.address),
  (passed) => {
    if (passed) {
      say("bevolut.check.passed");
      replace({ name: "review", transfer: props.transfer });
    }
  }
);
</script>
