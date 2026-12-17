<template>
  <div class="flex min-h-0 min-w-0 flex-1">
    <div
      class="sp-list-menu"
      role="radiogroup"
      aria-label="Wallet"
      aria-orientation="vertical"
    >
      <button
        v-for="item in ITEMS"
        :key="item.id"
        type="button"
        role="radio"
        class="sp-list-item"
        :aria-checked="shown === item.id"
        :disabled="draft !== null && item.id !== 'settings'"
        :tabindex="shown === item.id ? 0 : -1"
        @click="sparrow.showFunction(walletId, item.id)"
        @keydown.down.prevent="step(1)"
        @keydown.up.prevent="step(-1)"
      >
        <SparrowIcon :name="item.icon" class="text-[20px]" />
        {{ item.label }}
      </button>
    </div>
    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-auto">
      <SparrowSettingsPanel v-if="shown === 'settings'" :wallet-id="walletId" />
      <template v-else-if="runtime">
        <SparrowTransactionsPanel
          v-if="shown === 'transactions'"
          :wallet="runtime"
        />
        <SparrowSendPanel v-else-if="shown === 'send'" :wallet="runtime" />
        <SparrowReceivePanel
          v-else-if="shown === 'receive'"
          :wallet="runtime"
        />
        <SparrowAddressesPanel
          v-else-if="shown === 'addresses'"
          :wallet="runtime"
        />
        <SparrowUtxosPanel v-else :wallet="runtime" />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { SparrowFunction } from "~/composables/useSparrow";
import type { SparrowGlyph } from "~/utils/sparrowGlyphs";

const props = defineProps<{ walletId: string }>();
const sparrow = useSparrow();
const { wallet } = useSparrowWallets();

const ITEMS: { id: SparrowFunction; label: string; icon: SparrowGlyph }[] = [
  { icon: "bitcoin", id: "transactions", label: "Transactions" },
  { icon: "send", id: "send", label: "Send" },
  { icon: "arrow-down", id: "receive", label: "Receive" },
  { icon: "list", id: "addresses", label: "Addresses" },
  { icon: "coins", id: "utxos", label: "UTXOs" },
  { icon: "cog", id: "settings", label: "Settings" },
];

const draft = computed(
  () =>
    sparrow.drafts.value.find((entry) => entry.id === props.walletId) ?? null
);
const runtime = computed(() => wallet(props.walletId));

/** A new wallet only has Settings until it's applied. */
const shown = computed<SparrowFunction>(() =>
  draft.value ? "settings" : sparrow.functionOf(props.walletId)
);

function step(by: number) {
  if (draft.value) {
    return;
  }
  const index = ITEMS.findIndex((item) => item.id === shown.value);
  const next = ITEMS[(index + by + ITEMS.length) % ITEMS.length];
  if (next) {
    sparrow.showFunction(props.walletId, next.id);
    nextTick(() =>
      document
        .querySelector<HTMLElement>(".sp-list-item[aria-checked='true']")
        ?.focus()
    );
  }
}
</script>
