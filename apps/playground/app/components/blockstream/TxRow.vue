<template>
  <button
    type="button"
    class="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3 text-left transition-colors duration-100 hover:bg-[#2F2F2F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FD1FF]"
    @click="app.push({ name: 'tx', txid: tx.txid })"
  >
    <span
      class="grid size-10 shrink-0 place-items-center rounded-full"
      :class="
        tx.direction === 'in'
          ? 'bg-[#032E15] text-[#05DF72]'
          : 'bg-[#262626] text-white/85'
      "
    >
      <BlockstreamIcon
        :name="
          tx.direction === 'in'
            ? 'receive'
            : tx.direction === 'out'
              ? 'send'
              : 'refresh'
        "
        class="size-5"
      />
    </span>
    <span class="min-w-0 flex-1">
      <span class="block truncate text-[15px] font-semibold">{{ kind }}</span>
      <span class="block truncate text-[13px] text-white/60">
        {{ tx.memo || format.date(tx.time) }}
      </span>
    </span>
    <span class="flex shrink-0 flex-col items-end gap-1">
      <span
        class="text-[15px] font-semibold"
        :class="tx.direction === 'in' && 'text-[#05DF72]'"
      >
        {{ format.amount(tx.amount, { signed: true }) }}
      </span>
      <BlockstreamTxStatus :tx="tx" />
    </span>
  </button>
</template>

<script setup lang="ts">
import type { WalletTx } from "~/composables/useWalletView";

/** One transaction in a list: its direction, amount and confirmations. */
const props = defineProps<{ tx: WalletTx }>();
const { t } = useI18n();
const app = useBlockstream();
const format = useBlockstreamFormat();

const kind = computed(() => {
  if (props.tx.direction === "in") {
    return t("blockstream.tx.received");
  }
  return props.tx.direction === "out"
    ? t("blockstream.tx.sent")
    : t("blockstream.tx.moved");
});
</script>
