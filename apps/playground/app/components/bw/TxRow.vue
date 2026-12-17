<template>
  <li>
    <button
      type="button"
      class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors duration-100 hover:bg-bw-field focus-visible:bg-bw-field focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bw-link active:bg-bw-light"
      @click="emit('open')"
    >
      <span
        class="grid size-9 shrink-0 place-items-center rounded-full"
        :class="ballClass"
      >
        <BwIcon :name="icon" class="size-[18px]" />
      </span>
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="truncate text-[16px] font-medium text-bw-navy">
          {{ title }}
        </span>
        <span class="truncate text-[13px] text-bw-gray">{{ subtitle }}</span>
      </span>
      <span
        class="shrink-0 text-[15px] font-semibold tabular-nums"
        :class="tx.amount >= 0 ? 'text-bw-in' : 'text-bw-navy'"
      >
        {{ hidden ? "••••" : signed(tx.amount) }}
      </span>
    </button>
  </li>
</template>

<script setup lang="ts">
import type { WalletTx } from "~/composables/useWalletView";

const props = withDefaults(
  defineProps<{ tx: WalletTx; walletLabel?: string; hidden?: boolean }>(),
  { hidden: false, walletLabel: "" }
);
const emit = defineEmits<{ open: [] }>();

const { t, locale } = useI18n();
const now = useNow();
const { signed } = useBwFormat();

const icon = computed(() => {
  if (props.tx.pending) {
    return "clock";
  }
  return props.tx.amount >= 0 ? "receive" : "send";
});

const ballClass = computed(() => {
  if (props.tx.pending) {
    return "bg-bw-light text-bw-blue";
  }
  return props.tx.amount >= 0
    ? "bg-bw-in-bg text-bw-in"
    : "bg-bw-out-bg text-bw-out";
});

const when = computed(() =>
  relativeTime(props.tx.time, now.value, locale.value)
);

const title = computed(() => props.tx.memo || when.value);

const subtitle = computed(() => {
  const parts: string[] = [];
  if (props.tx.memo) {
    parts.push(when.value);
  }
  if (props.tx.pending) {
    parts.push(t("bw.tx.pending"));
  } else if (props.tx.coinbase) {
    parts.push(t("bw.tx.mined"));
  }
  if (props.walletLabel) {
    parts.push(props.walletLabel);
  }
  return parts.join(" · ") || t("bw.tx.confirmed");
});
</script>
