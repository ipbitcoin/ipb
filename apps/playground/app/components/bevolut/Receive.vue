<template>
  <BevolutScreen
    :title="t('bevolut.crypto.receiveTitle')"
    :lead="t('bevolut.receive.lead')"
    @back="pop"
  >
    <BevolutQr
      class="mx-auto mt-6"
      :text="account.address"
      :label="t('bevolut.receive.qr')"
    />
    <BevolutCard class="mt-6">
      <BevolutCopyRow
        :label="t('bevolut.receive.address')"
        :value="account.address"
      />
    </BevolutCard>
    <BevolutNotice class="mt-3">{{ t("bevolut.receive.note") }}</BevolutNotice>
    <template #footer>
      <div class="flex">
        <BevolutButton variant="grey" @click="openFaucet(account.address)">
          {{ t("bevolut.receive.faucet") }}
        </BevolutButton>
      </div>
    </template>
  </BevolutScreen>
</template>

<script setup lang="ts">
import type { BevolutAccount } from "~/composables/useBevolut";

const props = defineProps<{ account: BevolutAccount }>();
const { t } = useI18n();
const { pop } = useBevolut();
const { openFaucet } = useShell();
useShownQr(() => ({
  app: "bevolut",
  label: t("bevolut.receive.address"),
  parts: [props.account.address],
}));
</script>
