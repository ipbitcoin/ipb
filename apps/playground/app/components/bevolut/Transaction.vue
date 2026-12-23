<template>
  <BevolutScreen
    v-if="entry"
    :title="t(`bevolut.kinds.${entry.kind}`)"
    :lead="when(entry.time)"
    @back="pop"
  >
    <template #actions
      ><BevolutTxIcon :entry="entry" class="ml-auto size-10"
    /></template>
    <p
      class="mt-4 text-[34px] leading-tight font-bold tracking-[-0.02em] wrap-anywhere"
      :class="entry.failed ? 'text-white/50 line-through' : ''"
    >
      {{
        mask(
          entry.kind === "topUp" || entry.kind === "sell"
            ? euros(entry.cents, { signed: true })
            : btc(entry.sats, { signed: true })
        )
      }}
    </p>
    <BevolutCard class="mt-5">
      <dl class="divide-y divide-white/6">
        <BevolutRow :label="t('bevolut.transaction.state')">{{
          t(`bevolut.states.${state}`)
        }}</BevolutRow>
        <template v-if="entry.kind === 'buy' || entry.kind === 'sell'">
          <BevolutRow
            v-if="entry.kind === 'buy'"
            :label="t('bevolut.transaction.paid')"
            >{{ mask(euros(-entry.cents)) }}</BevolutRow
          >
          <BevolutRow v-else :label="t('bevolut.transaction.sold')">{{
            mask(btc(-entry.sats))
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.transaction.got')">{{
            mask(entry.kind === "buy" ? btc(entry.sats) : euros(entry.cents))
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.exchange.ours')">{{
            euros(Math.round((entry.rate ?? 0) * 100))
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.exchange.fee')">{{
            euros(entry.fee)
          }}</BevolutRow>
        </template>
        <template v-if="entry.kind === 'withdrawal'">
          <BevolutRow :label="t('bevolut.transaction.sent')">{{
            mask(btc(-entry.sats - entry.fee))
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.transaction.fees')">{{
            btc(entry.fee)
          }}</BevolutRow>
          <BevolutRow :label="t('bevolut.review.to')">{{
            entry.address
          }}</BevolutRow>
        </template>
      </dl>
    </BevolutCard>
    <BevolutNotice v-if="entry.failed" class="mt-3">{{
      t("bevolut.transaction.returned")
    }}</BevolutNotice>
    <template v-if="entry.txid">
      <BevolutCard class="mt-3">
        <BevolutCopyRow
          :label="t('bevolut.transaction.id')"
          :value="entry.txid"
          :shown="shortHash(entry.txid, 10)"
        />
      </BevolutCard>
    </template>
    <template v-if="entry.txid" #footer>
      <div class="flex">
        <BevolutButton
          variant="grey"
          @click="openExplorer(`/tx/${entry.txid}`)"
        >
          {{ t("bevolut.done.explorer") }}
        </BevolutButton>
      </div>
    </template>
  </BevolutScreen>
</template>

<script setup lang="ts">
import type { BevolutAccount } from "~/composables/useBevolut";

const props = defineProps<{ account: BevolutAccount; id: string }>();
const { t } = useI18n();
const { pop } = useBevolut();
const { openExplorer } = useShell();
const { btc, euros, mask, when } = useBevolutFormat();

const entry = computed(() =>
  props.account.entries.find((one) => one.id === props.id)
);
const state = computed(() => {
  if (entry.value?.failed) {
    return "failed";
  }
  return entry.value?.pending ? "pending" : "done";
});

// Gone from the list: its transaction was replaced or dropped.
watch(
  entry,
  (value) => {
    if (!value) {
      pop();
    }
  },
  { immediate: true }
);
</script>
