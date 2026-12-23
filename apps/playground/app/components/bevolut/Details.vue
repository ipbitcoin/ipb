<template>
  <BevolutScreen
    :title="t('bevolut.details.title')"
    :lead="t('bevolut.details.lead')"
    @back="pop"
  >
    <BevolutCard class="mt-6 divide-y divide-white/6">
      <BevolutCopyRow
        :label="t('bevolut.details.holder')"
        :value="t('bevolut.profile.name')"
      />
      <BevolutCopyRow
        label="IBAN"
        :value="account.iban"
        :shown="account.iban.replaceAll(/(.{4})(?=.)/g, '$1 ')"
      />
      <BevolutCopyRow label="BIC" :value="BANK_BIC" />
    </BevolutCard>
    <BevolutNotice class="mt-3">{{
      t("bevolut.details.invented")
    }}</BevolutNotice>
    <BevolutCard class="mt-3">
      <BevolutMenuRow
        icon="back"
        :title="t('bevolut.crypto.receiveTitle')"
        :hint="t('bevolut.crypto.receiveHint')"
        @click="push({ name: 'receive' })"
      />
      <BevolutMenuRow
        icon="plus"
        :title="t('bevolut.topUp.title')"
        :hint="t('bevolut.topUp.hint')"
        @click="push({ name: 'topUp' })"
      />
    </BevolutCard>
  </BevolutScreen>
</template>

<script setup lang="ts">
import { BANK_BIC } from "@ipb/playground-backend/shared/bank";

import type { BevolutAccount } from "~/composables/useBevolut";

defineProps<{ account: BevolutAccount }>();
const { t } = useI18n();
const { pop, push } = useBevolut();
</script>
