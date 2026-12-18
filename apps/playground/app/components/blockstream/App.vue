<template>
  <div
    class="relative flex h-full flex-col overflow-hidden font-brand text-white [--scrollbar-thumb:rgb(255_255_255/0.2)] [--scrollbar-thumb-hover:rgb(255_255_255/0.35)]"
    :class="layout === 'desktop' ? 'bg-[#121416]' : 'bg-[#101115]'"
    :lang="locale"
  >
    <div
      v-if="reset.notice.value"
      class="z-10 flex shrink-0 items-start gap-2 border-b border-[#7E2A0D] bg-[#432004] px-4 py-2.5 text-[13px] leading-snug text-[#fde9a6]"
      role="status"
    >
      <BlockstreamIcon
        name="warning"
        class="mt-px size-4 shrink-0 text-[#FDC700]"
      />
      <p class="flex-1">{{ t("blockstream.reset") }}</p>
      <button
        type="button"
        class="cursor-pointer rounded font-semibold focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        @click="reset.dismiss()"
      >
        {{ t("blockstream.common.close") }}
      </button>
    </div>
    <div class="relative min-h-0 flex-1">
      <BlockstreamDesktopShell v-if="layout === 'desktop'" />
      <BlockstreamMobileShell v-else />
      <BlockstreamDeviceSheet />
      <!-- The live region stays mounted, so the first toast is announced too. -->
      <div
        class="pointer-events-none absolute inset-x-4 z-50 mx-auto max-w-[420px]"
        :class="layout === 'desktop' ? 'bottom-6' : 'bottom-24'"
        role="status"
      >
        <Transition
          enter-active-class="transition-[opacity,translate] duration-200 ease-out"
          leave-active-class="transition-opacity duration-150 ease-out"
          enter-from-class="translate-y-2 opacity-0"
          leave-to-class="opacity-0"
        >
          <p
            v-if="snack"
            :key="snack.id"
            class="rounded-lg border border-[#404040] bg-[#262626] px-4 py-3 text-[14px] font-medium shadow-[0_12px_32px_-8px_rgb(0_0_0/0.7)]"
          >
            {{ t(snack.key, snack.params ?? {}) }}
          </p>
        </Transition>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { BlockstreamLayout } from "~/composables/useBlockstream";

/**
 * The Blockstream App clone, as a phone app or a desktop app. Both
 * layouts share one state: switching keeps the wallets, the session and
 * the screen.
 */
const props = defineProps<{ layout: BlockstreamLayout }>();
provideBlockstreamLayout(toRef(props, "layout"));

const { t, locale } = useI18n();
const app = useBlockstream();
const { snack } = app;
// The device link and the send flow keep their QR codes on the board.
useBlockstreamJade();
useBlockstreamSend();
const reset = useChainReset("blockstream");

// "Payment received" when a new incoming transaction shows up.
let seen: Set<string> | null = null;
let seenFor = "";
watch(
  () =>
    [app.session.value?.walletId ?? "", app.runtime.value?.txs.value] as const,
  ([walletId, txs]) => {
    if (!txs || !app.runtime.value?.loaded.value) {
      return;
    }
    if (!seen || seenFor !== walletId) {
      seen = new Set(txs.map((tx) => tx.txid));
      seenFor = walletId;
      return;
    }
    for (const tx of txs) {
      if (!seen.has(tx.txid)) {
        seen.add(tx.txid);
        if (tx.direction === "in") {
          app.toast("blockstream.receive.received");
        }
      }
    }
  },
  { immediate: true }
);
</script>
