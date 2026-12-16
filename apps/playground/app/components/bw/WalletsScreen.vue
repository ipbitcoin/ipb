<template>
  <div class="flex h-full flex-col">
    <header class="flex items-end justify-between px-4 pt-3 pb-2">
      <h1 tabindex="-1" class="text-[34px] leading-none font-bold outline-none">
        {{ t("bw.wallets.title") }}
      </h1>
      <div class="flex gap-2">
        <BwHeaderButton
          icon="plus"
          :label="t('bw.wallets.add')"
          @click="push({ name: 'add' })"
        />
        <BwHeaderButton
          icon="settings"
          :label="t('bw.settings.title')"
          @click="push({ name: 'settings' })"
        />
      </div>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto">
      <!-- Cards scroll sideways and snap, like the app's carousel. -->
      <ul
        ref="carousel"
        class="flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pt-2 pb-5 [scrollbar-width:none]"
        :class="dragging ? 'cursor-grabbing select-none' : 'cursor-grab'"
        :aria-label="t('bw.wallets.title')"
        v-on="dragHandlers"
      >
        <li
          v-for="wallet in list"
          :key="wallet.id"
          class="w-[82%] shrink-0 snap-center"
        >
          <BwWalletCard
            :label="wallet.stored.value?.label ?? ''"
            :balance="amount(wallet.balance.value)"
            :hidden="store.bluewallet.hidden.includes(wallet.id)"
            :latest="latestOf(wallet)"
            @click="push({ name: 'wallet', walletId: wallet.id })"
          />
        </li>
        <li class="w-[82%] shrink-0 snap-center">
          <div
            class="flex h-[178px] flex-col justify-between rounded-xl bg-bw-light p-4"
          >
            <div>
              <p class="text-[20px] font-bold">
                {{ t("bw.wallets.addTitle") }}
              </p>
              <p class="mt-1 text-[14px] leading-snug text-bw-muted">
                {{ t("bw.wallets.addBody") }}
              </p>
            </div>
            <button
              type="button"
              class="w-fit cursor-pointer rounded-full bg-bw-button px-5 py-2.5 text-[15px] font-semibold transition-colors duration-150 hover:bg-bw-button-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bw-link"
              @click="push({ name: 'add' })"
            >
              {{ t("bw.wallets.addNow") }}
            </button>
          </div>
        </li>
      </ul>

      <section>
        <h2 class="px-4 pb-1 text-[24px] font-bold">
          {{ t("bw.wallets.transactions") }}
        </h2>
        <ul v-if="recent.length > 0">
          <BwTxRow
            v-for="entry in recent"
            :key="`${entry.walletId}:${entry.tx.txid}`"
            :tx="entry.tx"
            :wallet-label="list.length > 1 ? entry.label : ''"
            :hidden="store.bluewallet.hidden.includes(entry.walletId)"
            @open="
              push({
                name: 'tx',
                txid: entry.tx.txid,
                walletId: entry.walletId,
              })
            "
          />
        </ul>
        <p
          v-else
          class="px-8 py-10 text-center text-[15px] leading-relaxed text-bw-gray"
        >
          {{
            list.length > 0 ? t("bw.wallets.noTxs") : t("bw.wallets.noWallets")
          }}
        </p>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { WalletRuntime } from "~/composables/useWallets";

const { t, locale } = useI18n();
const store = usePlaygroundStore();
const { push } = useBlueWallet();
const { list } = useWallets();
const { amount } = useBwFormat();
const now = useNow();
const carousel = useTemplateRef<HTMLElement>("carousel");
const { dragging, handlers: dragHandlers } = useDragScroll(carousel);

function latestOf(wallet: WalletRuntime): string {
  const tx = wallet.txs.value[0];
  return tx
    ? relativeTime(tx.time, now.value, locale.value)
    : t("bw.wallets.never");
}

const recent = computed(() =>
  list.value
    .flatMap((wallet) =>
      wallet.txs.value.map((tx) => ({
        label: wallet.stored.value?.label ?? "",
        tx,
        walletId: wallet.id,
      }))
    )
    .toSorted(
      (a, b) =>
        Number(b.tx.pending) - Number(a.tx.pending) || b.tx.time - a.tx.time
    )
    .slice(0, 25)
);
</script>
