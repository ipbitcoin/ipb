<template>
  <span
    class="rounded-full px-2 py-px text-[11px] font-semibold whitespace-nowrap"
    :class="tone"
  >
    {{ label }}
  </span>
</template>

<script setup lang="ts">
import type { WalletTx } from "~/composables/useWalletView";

/** Unconfirmed, "N/6 confirmations", or Completed. */
const props = defineProps<{ tx: WalletTx }>();
const { t } = useI18n();

const label = computed(() => {
  if (props.tx.pending) {
    return t("blockstream.tx.unconfirmed");
  }
  if (props.tx.confirmations < 6) {
    return t("blockstream.tx.confirmations", { count: props.tx.confirmations });
  }
  return t("blockstream.tx.completed");
});

const tone = computed(() => {
  if (props.tx.pending) {
    return "bg-[#432004] text-[#FDC700]";
  }
  return props.tx.confirmations < 6
    ? "bg-[#062F4A] text-[#00BCFF]"
    : "bg-[#032E15] text-[#05DF72]";
});
</script>
