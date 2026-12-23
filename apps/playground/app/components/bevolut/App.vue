<template>
  <div
    class="relative h-full overflow-hidden bg-black font-brand text-white [--bv-top:calc(var(--phone-top,0px)+24px)] [--scrollbar-thumb-hover:rgb(255_255_255/0.35)] [--scrollbar-thumb:rgb(255_255_255/0.2)]"
    :lang="locale"
  >
    <BevolutIntro v-if="!introduced || account === null || broken" />
    <!-- The account takes a moment to load: the logo, as apps start. -->
    <div
      v-else-if="!account"
      class="bv-splash grid h-full place-items-center"
      role="status"
    >
      <PlayAppIcon app="bevolut" class="size-[76px]" />
      <span class="sr-only">{{ t("bevolut.common.loading") }}</span>
    </div>
    <Transition
      v-else
      :name="direction === 'forward' ? 'bv-push' : 'bv-pop'"
      @after-enter="focusTitle"
    >
      <div :key="screenKey" class="absolute inset-0 bg-black">
        <BevolutTabs v-if="current.name === 'tabs'" :account="account" />
        <BevolutAsset v-else-if="current.name === 'asset'" :account="account" />
        <BevolutExchange
          v-else-if="current.name === 'exchange'"
          :account="account"
          :side="current.side"
        />
        <BevolutTopUp v-else-if="current.name === 'topUp'" :account="account" />
        <BevolutDetails
          v-else-if="current.name === 'details'"
          :account="account"
        />
        <BevolutReceive
          v-else-if="current.name === 'receive'"
          :account="account"
        />
        <BevolutSend v-else-if="current.name === 'send'" :account="account" />
        <BevolutSendAmount
          v-else-if="current.name === 'sendAmount'"
          :account="account"
          :transfer="current.transfer"
        />
        <BevolutCheck
          v-else-if="current.name === 'check'"
          :account="account"
          :transfer="current.transfer"
        />
        <BevolutReview
          v-else-if="current.name === 'review'"
          :account="account"
          :transfer="current.transfer"
        />
        <BevolutDone v-else-if="current.name === 'done'" :done="current.done" />
        <BevolutTransactions
          v-else-if="current.name === 'transactions'"
          :account="account"
          :search="current.search"
        />
        <BevolutTransaction
          v-else-if="current.name === 'transaction'"
          :id="current.id"
          :account="account"
        />
        <BevolutProfile
          v-else-if="current.name === 'profile'"
          :account="account"
        />
        <BevolutFees v-else-if="current.name === 'fees'" :account="account" />
      </div>
    </Transition>

    <!-- Always there: this only looks like a bank. -->
    <p
      class="pointer-events-none absolute inset-x-0 top-(--phone-top,0px) z-30 flex h-6 items-center justify-center text-[11px] font-medium"
    >
      <span class="rounded-full bg-black/35 px-2.5 py-0.5">{{
        t("bevolut.banner")
      }}</span>
    </p>

    <div
      v-if="introduced && reset.notice.value"
      class="absolute inset-x-3 top-[calc(var(--bv-top)+4px)] z-30 flex items-start gap-3 rounded-[18px] bg-[#2b2b2e] p-3.5 text-[14px] leading-snug shadow-[0_16px_40px_-12px_rgb(0_0_0/0.8)]"
      role="status"
    >
      <BevolutIcon name="info" class="mt-px size-5 shrink-0 text-bv-link" />
      <p class="flex-1 text-pretty">{{ t("bevolut.reset") }}</p>
      <button
        type="button"
        class="cursor-pointer rounded font-semibold text-bv-link focus-visible:outline-2 focus-visible:outline-bv-link"
        @click="reset.dismiss()"
      >
        {{ t("bevolut.common.close") }}
      </button>
    </div>

    <!-- Where sheets go, over the whole screen. -->
    <div id="bevolut-sheets" />

    <!-- The live region stays mounted, so the first toast is announced too. -->
    <div
      class="pointer-events-none absolute inset-x-4 bottom-[calc(var(--phone-bottom,0px)+84px)] z-50 flex justify-center"
      role="status"
    >
      <Transition
        enter-active-class="transition-[opacity,translate] duration-200 ease-out"
        leave-active-class="transition-opacity duration-150 ease-out"
        enter-from-class="translate-y-2 opacity-0"
        leave-to-class="opacity-0"
      >
        <p
          v-if="toast"
          :key="toast.id"
          class="rounded-full bg-white px-4 py-2.5 text-center text-[14px] font-semibold text-black shadow-[0_12px_32px_-8px_rgb(0_0_0/0.8)]"
        >
          {{ t(toast.key) }}
        </p>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
/** Bevolut: a parody bank app, where bitcoin is somebody else's to keep. */
const { t, locale } = useI18n();
const { account, current, direction, introduced, loadError, stack, toast } =
  useBevolut();
/** The account never loaded, and won't by itself. */
const broken = computed(() => !account.value && Boolean(loadError.value));
const reset = useChainReset("bevolut");

/** A new screen each time the stack grows or shrinks, even to the same name. */
const screenKey = computed(() => `${stack.value.length}:${current.value.name}`);

/** Moves focus to the new screen's title, so keyboard users are not left behind. */
function focusTitle(element: Element) {
  if (!element.contains(document.activeElement)) {
    element.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }
}
</script>

<style>
/* Late enough that a quick load shows no flash of it. */
.bv-splash {
  animation: bv-splash 200ms 150ms ease-out both;
}

@keyframes bv-splash {
  from {
    opacity: 0;
  }
}

.bv-push-enter-active,
.bv-push-leave-active,
.bv-pop-enter-active,
.bv-pop-leave-active {
  transition:
    transform 380ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 380ms cubic-bezier(0.32, 0.72, 0, 1);
}

.bv-push-enter-from,
.bv-pop-leave-to {
  transform: translateX(100%);
}

.bv-push-leave-to,
.bv-pop-enter-from {
  transform: translateX(-28%);
  opacity: 0.5;
}

.bv-push-enter-active,
.bv-pop-leave-active {
  z-index: 2;
}

@media (prefers-reduced-motion: reduce) {
  .bv-push-enter-active,
  .bv-push-leave-active,
  .bv-pop-enter-active,
  .bv-pop-leave-active {
    transition: opacity 150ms ease-out;
  }

  .bv-push-enter-from,
  .bv-push-leave-to,
  .bv-pop-enter-from,
  .bv-pop-leave-to {
    transform: none;
    opacity: 0;
  }
}
</style>
