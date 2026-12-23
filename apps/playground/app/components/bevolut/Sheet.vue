<template>
  <Teleport defer to="#bevolut-sheets">
    <Transition name="bv-sheet" :duration="{ enter: 320, leave: 220 }">
      <div
        v-if="open"
        class="bv-sheet-shade absolute inset-0 z-40 flex flex-col justify-end bg-black/60"
        @click.self="close"
        @keydown.esc.stop="close"
        @keydown.tab="trapFocus($event, panel)"
      >
        <!-- Lighter than the screens, and so are the cards on it. -->
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
          class="bv-sheet-panel max-h-[88%] overflow-y-auto rounded-t-[24px] bg-[#1a1a1b] px-4 pt-4 pb-[calc(var(--phone-bottom,0px)+16px)] outline-none [--color-bv-card:#28282a] [--color-bv-raised:#3a3a3d]"
        >
          <div class="mb-3 flex items-center justify-between gap-3">
            <h2 class="text-[22px] leading-tight font-bold tracking-[-0.02em]">
              {{ title }}
            </h2>
            <BevolutRoundButton
              icon="close"
              :label="t('bevolut.common.close')"
              @click="close"
            />
          </div>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
defineProps<{ title: string }>();
const open = defineModel<boolean>("open", { required: true });
const { t } = useI18n();
const panel = useTemplateRef("panel");
let opener: Element | null = null;

function close() {
  open.value = false;
}

watch(open, async (value) => {
  if (value) {
    opener = document.activeElement;
    await nextTick();
    panel.value?.focus({ preventScroll: true });
  } else if (opener instanceof HTMLElement) {
    opener.focus({ preventScroll: true });
  }
});
</script>

<style scoped>
.bv-sheet-enter-active {
  transition: opacity 200ms ease-out;
}

.bv-sheet-leave-active {
  transition: opacity 200ms ease-in;
}

.bv-sheet-enter-active .bv-sheet-panel {
  transition: transform 320ms cubic-bezier(0.32, 0.72, 0, 1);
}

.bv-sheet-leave-active .bv-sheet-panel {
  transition: transform 220ms cubic-bezier(0.4, 0, 1, 1);
}

.bv-sheet-enter-from,
.bv-sheet-leave-to {
  opacity: 0;
}

.bv-sheet-enter-from .bv-sheet-panel,
.bv-sheet-leave-to .bv-sheet-panel {
  transform: translateY(100%);
}

@media (prefers-reduced-motion: reduce) {
  .bv-sheet-enter-active .bv-sheet-panel,
  .bv-sheet-leave-active .bv-sheet-panel {
    transition: none;
  }

  .bv-sheet-enter-from .bv-sheet-panel,
  .bv-sheet-leave-to .bv-sheet-panel {
    transform: none;
  }
}
</style>
