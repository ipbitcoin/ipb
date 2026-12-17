<template>
  <div
    class="relative flex h-full flex-col overflow-hidden bg-white font-system text-bw-navy"
  >
    <div
      v-if="resetNotice"
      class="z-10 flex items-start gap-2 bg-bw-change-bg px-4 py-2.5 text-[13px] leading-snug text-[#8a4b16]"
      role="status"
    >
      <BwIcon name="info" class="mt-px size-4 shrink-0" />
      <p class="flex-1">{{ t("bw.reset") }}</p>
      <button
        type="button"
        class="cursor-pointer rounded font-semibold focus-visible:outline-2 focus-visible:outline-bw-link"
        @click="resetNotice = false"
      >
        {{ t("bw.common.close") }}
      </button>
    </div>
    <div class="relative min-h-0 flex-1">
      <Transition
        :name="direction === 'forward' ? 'bw-push' : 'bw-pop'"
        @after-enter="focusTitle"
      >
        <div :key="screenKey" class="absolute inset-0 bg-white">
          <BwWalletsScreen v-if="current.name === 'wallets'" />
          <BwAddWalletScreen v-else-if="current.name === 'add'" />
          <BwBackupScreen
            v-else-if="current.name === 'backup'"
            :wallet-id="current.walletId"
            :fresh="current.fresh"
          />
          <BwImportScreen v-else-if="current.name === 'import'" />
          <BwWalletScreen
            v-else-if="current.name === 'wallet'"
            :wallet-id="current.walletId"
          />
          <BwReceiveScreen
            v-else-if="current.name === 'receive'"
            :wallet-id="current.walletId"
          />
          <BwSendScreen
            v-else-if="current.name === 'send'"
            :wallet-id="current.walletId"
            :request="current.request"
          />
          <BwConfirmScreen
            v-else-if="current.name === 'confirm'"
            :wallet-id="current.walletId"
            :draft="current.draft"
          />
          <BwSuccessScreen
            v-else-if="current.name === 'success'"
            :wallet-id="current.walletId"
            :amount="current.amount"
            :fee="current.fee"
            :txid="current.txid"
          />
          <BwTxScreen
            v-else-if="current.name === 'tx'"
            :wallet-id="current.walletId"
            :txid="current.txid"
          />
          <BwCoinControlScreen
            v-else-if="current.name === 'coins'"
            :wallet-id="current.walletId"
          />
          <BwWalletSettingsScreen
            v-else-if="current.name === 'walletSettings'"
            :wallet-id="current.walletId"
          />
          <BwAddressesScreen
            v-else-if="current.name === 'addresses'"
            :wallet-id="current.walletId"
          />
          <BwSettingsScreen v-else-if="current.name === 'settings'" />
        </div>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
const { t } = useI18n();
const { current, direction, stack } = useBlueWallet();
const store = usePlaygroundStore();
const status = useChainStatus();
const resetNotice = ref(false);

/** A new screen each time the stack grows or shrinks, even to the same name. */
const screenKey = computed(() => `${stack.value.length}:${current.value.name}`);

/** Moves focus to the new screen's title, so keyboard users are not left behind. */
function focusTitle(element: Element) {
  element.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
}

// An admin reset starts a new chain: wallets keep their seeds, not their coins.
watch(
  () => status.value?.genesisHash,
  (genesis) => {
    if (!genesis) {
      return;
    }
    if (store.value.genesisHash && store.value.genesisHash !== genesis) {
      resetNotice.value = true;
      for (const wallet of store.value.wallets) {
        wallet.frozen = [];
        wallet.memos = {};
      }
    }
    store.value.genesisHash = genesis;
  },
  { immediate: true }
);
</script>

<style>
.bw-push-enter-active,
.bw-push-leave-active,
.bw-pop-enter-active,
.bw-pop-leave-active {
  transition:
    transform 380ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 380ms cubic-bezier(0.32, 0.72, 0, 1);
}

.bw-push-enter-from {
  transform: translateX(100%);
}

.bw-push-leave-to {
  transform: translateX(-28%);
  opacity: 0.6;
}

.bw-push-enter-active,
.bw-pop-leave-active {
  z-index: 2;
  box-shadow: -8px 0 24px -12px rgb(0 0 0 / 0.25);
}

.bw-pop-enter-from {
  transform: translateX(-28%);
  opacity: 0.6;
}

.bw-pop-leave-to {
  transform: translateX(100%);
}

@media (prefers-reduced-motion: reduce) {
  .bw-push-enter-active,
  .bw-push-leave-active,
  .bw-pop-enter-active,
  .bw-pop-leave-active {
    transition: opacity 150ms ease-out;
  }

  .bw-push-enter-from,
  .bw-push-leave-to,
  .bw-pop-enter-from,
  .bw-pop-leave-to {
    transform: none;
    opacity: 0;
  }
}
</style>
