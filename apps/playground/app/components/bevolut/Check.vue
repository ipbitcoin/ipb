<template>
  <BevolutScreen
    :title="t('bevolut.check.title')"
    :lead="t('bevolut.check.lead', { amount: euros(OWNERSHIP_CHECK_ABOVE) })"
    @back="pop"
  >
    <template v-if="check">
      <BevolutCard class="mt-5 divide-y divide-white/6">
        <dl>
          <BevolutRow :label="t('bevolut.check.from')">
            <span class="line-clamp-2">{{
              transfer.label ?? shortHash(transfer.address, 6)
            }}</span>
          </BevolutRow>
        </dl>
        <BevolutCopyRow
          :label="t('bevolut.check.amount')"
          :value="satsToBtc(check.sats)"
          :shown="btc(check.sats)"
        />
        <BevolutCopyRow
          :label="t('bevolut.check.to')"
          :value="account.address"
        />
      </BevolutCard>
      <BevolutQr
        class="mx-auto mt-4"
        :text="request"
        :label="t('bevolut.check.qr')"
        small
      />
      <BevolutNotice class="mt-4" icon="shield">{{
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
      <template v-else>
        <p
          class="flex items-center justify-center gap-2.5 text-[14px] text-white/80"
          role="status"
        >
          <span
            aria-hidden="true"
            class="size-4 animate-spin rounded-full border-2 border-bv-link border-r-transparent"
          />
          {{ check ? t("bevolut.check.waiting") : t("bevolut.common.loading") }}
        </p>
        <div v-if="check" class="flex">
          <BevolutButton @click="pay">
            {{
              transfer.app
                ? t("bevolut.check.open", {
                    name: t(`apps.${transfer.app}.name`),
                  })
                : t("bevolut.check.copy")
            }}
          </BevolutButton>
        </div>
      </template>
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
const { openApp } = useShell();
const { pop, replace, say, token } = useBevolut();
const { btc, euros } = useBevolutFormat();
const { busy, failure, run } = useBevolutAction();
const copy = useBevolutCopy();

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

/** Hands the request to the wallet it is for, to paste there. */
async function pay() {
  await copy(request.value);
  if (props.transfer.app) {
    openApp(props.transfer.app);
  }
}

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
