<template>
  <div v-if="wallet" class="relative flex h-full flex-col">
    <div class="shrink-0 bg-linear-to-r from-[#68bbe1] to-[#3b73d4] text-white">
      <BwHeader inverse>
        <template #right>
          <BwHeaderButton
            inverse
            icon="more"
            :label="t('bw.walletSettings.title')"
            @click="push({ name: 'walletSettings', walletId })"
          />
        </template>
      </BwHeader>
      <div class="px-5 pt-1 pb-5">
        <p class="truncate text-[17px] font-medium">
          {{ wallet.stored.value?.label }}
        </p>
        <div class="mt-1 flex items-center gap-2">
          <button
            type="button"
            class="min-w-0 cursor-pointer truncate rounded text-left text-[32px] leading-tight font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-white"
            :aria-label="t('bw.wallet.changeUnit')"
            @click="cycleUnit"
          >
            {{ hidden ? "••••••" : amount(wallet.balance.value) }}
          </button>
          <button
            type="button"
            class="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-opacity duration-100 focus-visible:outline-2 focus-visible:outline-white active:opacity-50"
            :aria-label="hidden ? t('bw.wallet.show') : t('bw.wallet.hide')"
            :aria-pressed="hidden"
            @click="toggleHidden"
          >
            <BwIcon :name="hidden ? 'eyeOff' : 'eye'" class="size-5" />
          </button>
        </div>
        <p
          v-if="wallet.pendingBalance.value > 0 && !hidden"
          class="mt-1 text-[13px] text-white/85"
        >
          {{
            t("bw.wallet.pending", {
              amount: amount(wallet.pendingBalance.value),
            })
          }}
        </p>
        <p
          v-if="immature > 0 && !hidden"
          class="mt-0.5 text-[13px] text-white/85"
        >
          {{ t("bw.wallet.immature", { amount: amount(immature) }) }}
        </p>
      </div>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto pb-28">
      <h2 class="px-4 pt-4 pb-1 text-[24px] font-bold">
        {{ t("bw.wallets.transactions") }}
      </h2>
      <ul v-if="wallet.txs.value.length > 0">
        <BwTxRow
          v-for="tx in wallet.txs.value"
          :key="tx.txid"
          :tx="tx"
          :hidden="hidden"
          @open="push({ name: 'tx', txid: tx.txid, walletId })"
        />
      </ul>
      <div
        v-else-if="wallet.loaded.value"
        class="flex flex-col items-center px-8 py-10 text-center"
      >
        <p class="text-[17px] font-semibold">{{ t("bw.wallet.emptyTitle") }}</p>
        <p class="mt-1.5 text-[14px] leading-relaxed text-bw-gray">
          {{ t("bw.wallet.emptyBody") }}
        </p>
        <button
          type="button"
          class="mt-5 cursor-pointer rounded-full bg-bw-button px-5 py-2.5 text-[15px] font-semibold transition-colors duration-150 hover:bg-bw-button-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bw-link"
          @click="openFaucet(wallet.receiveAddress.value)"
        >
          {{ t("bw.wallet.faucet") }}
        </button>
      </div>
      <p v-else class="px-8 py-10 text-center text-[15px] text-bw-gray">
        {{ t("bw.common.loading") }}
      </p>
    </div>

    <!-- Receive and Send float over the list, as in the app. -->
    <div
      class="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center"
    >
      <div
        class="pointer-events-auto flex overflow-hidden rounded-full bg-bw-navy text-white shadow-[0_8px_24px_-6px_rgb(12_37_80/0.5)]"
      >
        <button
          type="button"
          class="flex h-[50px] cursor-pointer items-center gap-2 pr-5 pl-6 text-[16px] font-semibold transition-colors duration-100 hover:bg-white/10 focus-visible:bg-white/15 focus-visible:outline-none"
          @click="push({ name: 'receive', walletId })"
        >
          <BwIcon name="receive" class="size-5" />{{ t("bw.wallet.receive") }}
        </button>
        <span aria-hidden="true" class="my-3 w-px bg-white/25" />
        <button
          type="button"
          class="flex h-[50px] cursor-pointer items-center gap-2 pr-6 pl-5 text-[16px] font-semibold transition-colors duration-100 hover:bg-white/10 focus-visible:bg-white/15 focus-visible:outline-none"
          @click="push({ name: 'send', walletId })"
        >
          <BwIcon name="send" class="size-5" />{{ t("bw.wallet.send") }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BalanceUnit } from "~/composables/usePlaygroundStore";

const props = defineProps<{ walletId: string }>();
const { t } = useI18n();
const store = usePlaygroundStore();
const { push } = useBlueWallet();
const { wallet: walletById } = useWallets();
const { openFaucet } = useShell();
const { amount, price } = useBwFormat();

const wallet = computed(() => walletById(props.walletId));
const hidden = computed(() =>
  store.value.bluewallet.hidden.includes(props.walletId)
);
const immature = computed(() =>
  (wallet.value?.coins.value ?? [])
    .filter((coin) => coin.immature)
    .reduce((sum, coin) => sum + coin.value, 0)
);

function toggleHidden() {
  const list = store.value.bluewallet.hidden;
  store.value.bluewallet.hidden = hidden.value
    ? list.filter((id) => id !== props.walletId)
    : [...list, props.walletId];
}

function cycleUnit() {
  const order: BalanceUnit[] = price.value
    ? ["btc", "sats", "fiat"]
    : ["btc", "sats"];
  const index = order.indexOf(store.value.bluewallet.unit);
  store.value.bluewallet.unit = order[(index + 1) % order.length] ?? "btc";
}
</script>
