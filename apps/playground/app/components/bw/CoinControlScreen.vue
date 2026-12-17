<template>
  <div v-if="wallet" class="flex h-full flex-col">
    <BwHeader :title="t('bw.coins.title')" />
    <p class="px-5 pb-3 text-[14px] leading-relaxed text-bw-muted">
      {{ t("bw.coins.body") }}
    </p>
    <ul
      v-if="wallet.coins.value.length > 0"
      class="min-h-0 flex-1 overflow-y-auto border-t border-bw-border"
    >
      <li
        v-for="coin in wallet.coins.value"
        :key="outpointOf(coin)"
        class="flex items-center gap-3 border-b border-bw-border px-4 py-3"
      >
        <input
          :id="`coin-${outpointOf(coin)}`"
          type="checkbox"
          class="size-5 shrink-0 cursor-pointer accent-[#2f5fb3] disabled:cursor-not-allowed"
          :checked="picked.has(outpointOf(coin))"
          :disabled="coin.immature"
          @change="toggle(outpointOf(coin))"
        />
        <label
          :for="`coin-${outpointOf(coin)}`"
          class="flex min-w-0 flex-1 cursor-pointer flex-col"
        >
          <span class="text-[16px] font-semibold tabular-nums">{{
            amount(coin.value)
          }}</span>
          <span class="truncate font-mono text-[12px] text-bw-muted">{{
            shortHash(coin.address, 10)
          }}</span>
          <span class="mt-1 flex flex-wrap gap-1.5 text-[11px] font-semibold">
            <span class="rounded bg-bw-light px-1.5 py-0.5">{{
              coin.chain === 1 ? t("bw.coins.change") : t("bw.coins.received")
            }}</span>
            <span
              v-if="coin.immature"
              class="rounded bg-bw-change-bg px-1.5 py-0.5 text-[#8a4b16]"
              >{{ t("bw.coins.immature") }}</span
            >
            <span
              v-else-if="coin.confirmations === 0"
              class="rounded bg-bw-change-bg px-1.5 py-0.5 text-[#8a4b16]"
              >{{ t("bw.coins.unconfirmed") }}</span
            >
            <span
              v-else
              class="rounded bg-bw-in-bg px-1.5 py-0.5 text-[#1e7a63]"
              >{{
                t(
                  "bw.tx.confirmations",
                  { count: coin.confirmations },
                  coin.confirmations
                )
              }}</span
            >
            <span
              v-if="coin.frozen"
              class="rounded bg-[#e3f1ff] px-1.5 py-0.5 text-bw-blue"
              >{{ t("bw.coins.frozen") }}</span
            >
          </span>
        </label>
        <button
          type="button"
          class="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-bw-link"
          :class="
            coin.frozen
              ? 'bg-[#e3f1ff] text-bw-blue'
              : 'text-bw-gray hover:bg-bw-light'
          "
          :aria-pressed="coin.frozen"
          :aria-label="
            coin.frozen ? t('bw.coins.unfreeze') : t('bw.coins.freeze')
          "
          @click="toggleFrozen(outpointOf(coin))"
        >
          <BwIcon name="freeze" class="size-5" />
        </button>
      </li>
    </ul>
    <p v-else class="flex-1 px-8 py-10 text-center text-[15px] text-bw-gray">
      {{ t("bw.coins.empty") }}
    </p>
    <div class="flex flex-col gap-2 px-5 pt-4 pb-6">
      <BwButton :disabled="picked.size === 0" @click="use">
        {{
          t("bw.coins.use", { count: picked.size, amount: amount(pickedValue) })
        }}
      </BwButton>
      <button
        v-if="picked.size > 0"
        type="button"
        class="cursor-pointer rounded py-1 text-[15px] font-semibold text-bw-blue focus-visible:outline-2 focus-visible:outline-bw-link"
        @click="clear"
      >
        {{ t("bw.coins.clear") }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { outpointOf } from "~/utils/wallet";

const props = defineProps<{ walletId: string }>();
const { t } = useI18n();
const store = usePlaygroundStore();
const { pop, coinSelection } = useBlueWallet();
const { wallet: walletById } = useWallets();
const { amount } = useBwFormat();

const wallet = computed(() => walletById(props.walletId));
const picked = ref(new Set(coinSelection.value[props.walletId]));
const pickedValue = computed(() =>
  (wallet.value?.coins.value ?? [])
    .filter((coin) => picked.value.has(outpointOf(coin)))
    .reduce((sum, coin) => sum + coin.value, 0)
);

function toggle(outpoint: string) {
  const next = new Set(picked.value);
  if (next.has(outpoint)) {
    next.delete(outpoint);
  } else {
    next.add(outpoint);
  }
  picked.value = next;
}

function toggleFrozen(outpoint: string) {
  const stored = store.value.wallets.find(
    (entry) => entry.id === props.walletId
  );
  if (!stored) {
    return;
  }
  stored.frozen = stored.frozen.includes(outpoint)
    ? stored.frozen.filter((entry) => entry !== outpoint)
    : [...stored.frozen, outpoint];
}

function use() {
  coinSelection.value = {
    ...coinSelection.value,
    [props.walletId]: [...picked.value],
  };
  pop();
}

function clear() {
  picked.value = new Set();
  coinSelection.value = { ...coinSelection.value, [props.walletId]: [] };
}
</script>
