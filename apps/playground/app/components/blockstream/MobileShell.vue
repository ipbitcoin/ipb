<template>
  <div class="relative h-full">
    <Transition
      :name="direction === 'forward' ? 'bs-push' : 'bs-pop'"
      @after-enter="focusTitle"
    >
      <div
        :key="screenKey"
        class="absolute inset-0 flex flex-col overflow-hidden bg-[#101115]"
      >
        <BlockstreamMobileWallet
          v-if="current.name === 'wallet'"
          :tab="current.tab"
        />
        <BlockstreamScreen v-else :route="current" />
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
/** The phone layout: one screen at a time, pushed and popped. */
const { current, direction, stack } = useBlockstream();

/** A new screen when the stack grows or shrinks; tabs swap in place. */
const screenKey = computed(() => `${stack.value.length}:${current.value.name}`);

/**
 * Focus follows to the new screen, for keyboard users: its PIN pad or
 * other main field if it has one, else its title.
 */
function focusTitle(element: Element) {
  (
    element.querySelector<HTMLElement>("[data-autofocus]") ??
    element.querySelector<HTMLElement>("h1")
  )?.focus({ preventScroll: true });
}
</script>

<style>
.bs-push-enter-active,
.bs-push-leave-active,
.bs-pop-enter-active,
.bs-pop-leave-active {
  transition:
    transform 360ms cubic-bezier(0.32, 0.72, 0, 1),
    opacity 360ms cubic-bezier(0.32, 0.72, 0, 1);
}

.bs-push-enter-from {
  transform: translateX(100%);
}

.bs-push-leave-to {
  transform: translateX(-25%);
  opacity: 0.5;
}

.bs-push-enter-active,
.bs-pop-leave-active {
  z-index: 2;
  box-shadow: -8px 0 24px -12px rgb(0 0 0 / 0.6);
}

.bs-pop-enter-from {
  transform: translateX(-25%);
  opacity: 0.5;
}

.bs-pop-leave-to {
  transform: translateX(100%);
}

@media (prefers-reduced-motion: reduce) {
  .bs-push-enter-active,
  .bs-push-leave-active,
  .bs-pop-enter-active,
  .bs-pop-leave-active {
    transition: opacity 150ms ease-out;
  }

  .bs-push-enter-from,
  .bs-push-leave-to,
  .bs-pop-enter-from,
  .bs-pop-leave-to {
    transform: none;
    opacity: 0;
  }
}
</style>
