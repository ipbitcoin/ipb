<template>
  <Teleport defer to="#bevolut-sheets">
    <Transition
      enter-active-class="transition-opacity duration-200 ease-out"
      leave-active-class="transition-opacity duration-150 ease-out"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="absolute inset-0 z-40 flex flex-col justify-end bg-black/60"
        @click.self="close"
        @keydown.esc.stop="close"
        @keydown.tab="trapFocus($event, panel)"
      >
        <div
          ref="panel"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
          class="bv-sheet max-h-[88%] overflow-y-auto rounded-t-[28px] bg-[#1f1f22] px-4 pt-2.5 pb-[calc(var(--phone-bottom,0px)+16px)] outline-none"
        >
          <div
            aria-hidden="true"
            class="mx-auto mb-4 h-1 w-9 rounded-full bg-white/25"
          />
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
.bv-sheet {
  animation: bv-sheet-up 320ms cubic-bezier(0.32, 0.72, 0, 1);
}

@keyframes bv-sheet-up {
  from {
    transform: translateY(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .bv-sheet {
    animation: none;
  }
}
</style>
