<template>
  <div class="flex h-full flex-col items-center px-6 pt-20 pb-6 text-center">
    <span
      class="success-ball grid size-[120px] place-items-center rounded-full bg-bw-button text-[#0f5cc0]"
    >
      <BwIcon name="check" class="success-check size-14" />
    </span>
    <p class="mt-8 text-[36px] leading-tight font-bold tabular-nums">
      {{ formatBtc(amount) }} <span class="text-[18px]">BTC</span>
    </p>
    <p class="mt-1 text-[15px] text-bw-gray">
      {{ t("bw.success.fee", { fee: amountIn(fee, "sats") }) }}
    </p>
    <button
      type="button"
      class="mt-6 cursor-pointer rounded px-2 py-1 text-[15px] font-semibold text-bw-blue focus-visible:outline-2 focus-visible:outline-bw-link"
      @click="openExplorer(`/tx/${txid}`)"
    >
      {{ t("bw.tx.explorer") }}
    </button>
    <div class="mt-auto w-full">
      <BwButton @click="reset({ name: 'wallet', walletId })">{{
        t("bw.success.done")
      }}</BwButton>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ walletId: string; amount: number; fee: number; txid: string }>();
const { t } = useI18n();
const { amount: amountIn } = useBwFormat();
const { reset } = useBlueWallet();
const { openExplorer } = useShell();
</script>

<style scoped>
.success-ball {
  animation: pop 420ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
}

.success-check {
  animation: draw 320ms 180ms cubic-bezier(0.23, 1, 0.32, 1) both;
}

@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
}

@keyframes draw {
  from {
    opacity: 0;
    transform: scale(0.5);
  }
}

@media (prefers-reduced-motion: reduce) {
  .success-ball,
  .success-check {
    animation: none;
  }
}
</style>
