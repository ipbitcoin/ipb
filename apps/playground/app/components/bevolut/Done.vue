<template>
  <div class="flex h-full flex-col pt-(--bv-top)">
    <div
      class="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 text-center"
    >
      <span
        class="bv-pop-in grid size-20 place-items-center rounded-full bg-bv-blue"
      >
        <BevolutIcon name="check" class="size-10" />
      </span>
      <h1
        tabindex="-1"
        class="mt-6 text-[28px] leading-tight font-bold tracking-[-0.02em] text-balance outline-none"
      >
        {{ title }}
      </h1>
      <p
        class="mt-2 max-w-[300px] text-[16px] leading-snug text-pretty text-bv-muted"
      >
        {{ t(`bevolut.done.${done.kind}Text`) }}
      </p>
    </div>
    <footer
      class="flex shrink-0 flex-col gap-2.5 px-4 pt-3 pb-[calc(var(--phone-bottom,0px)+16px)]"
    >
      <div v-if="next" class="flex">
        <BevolutButton @click="next.run()">{{ next.label }}</BevolutButton>
      </div>
      <div class="flex">
        <BevolutButton variant="grey" @click="home()">
          {{ t("bevolut.done.action") }}
        </BevolutButton>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import type { BevolutDone } from "~/composables/useBevolut";

const props = defineProps<{ done: BevolutDone }>();
const { t } = useI18n();
const { home, replace } = useBevolut();
const { openExplorer } = useShell();
const { btc, euros } = useBevolutFormat();

const title = computed(() => {
  const { done } = props;
  const amount =
    done.kind === "topUp" || done.kind === "sell"
      ? euros(done.cents)
      : btc(done.sats);
  return t(`bevolut.done.${done.kind}`, { amount });
});

/** What comes after: spend the euros, take the bitcoin, or watch it go. */
const next = computed(() => {
  const { done } = props;
  if (done.kind === "topUp") {
    return {
      label: t("bevolut.exchange.buy"),
      run: () => replace({ name: "exchange", side: "buy" }),
    };
  }
  if (done.kind === "buy") {
    return {
      label: t("bevolut.keys.action"),
      run: () => replace({ name: "send" }),
    };
  }
  if (done.kind === "withdrawal") {
    return {
      label: t("bevolut.done.explorer"),
      run: () => openExplorer(`/tx/${done.txid}`),
    };
  }
  return null;
});
</script>

<style scoped>
.bv-pop-in {
  animation: bv-pop-in 420ms cubic-bezier(0.2, 1.3, 0.4, 1) both;
}

@keyframes bv-pop-in {
  from {
    transform: scale(0.6);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bv-pop-in {
    animation: none;
  }
}
</style>
