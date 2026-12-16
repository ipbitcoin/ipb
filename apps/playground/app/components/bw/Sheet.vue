<template>
  <Transition
    enter-active-class="transition-opacity duration-200 ease-out"
    leave-active-class="transition-opacity duration-150 ease-out"
    enter-from-class="opacity-0"
    leave-to-class="opacity-0"
  >
    <div
      v-if="open"
      class="absolute inset-0 z-40 flex flex-col justify-end bg-black/35"
      @click.self="close"
      @keydown.esc.stop="close"
      @keydown.tab="trap"
    >
      <div
        ref="panel"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        tabindex="-1"
        class="sheet-panel max-h-[85%] overflow-y-auto rounded-t-[14px] bg-white px-5 pt-2 pb-6 text-bw-navy outline-none"
      >
        <div
          aria-hidden="true"
          class="mx-auto mb-3 h-1 w-9 rounded-full bg-bw-border"
        />
        <div class="mb-4 flex items-center justify-between gap-3">
          <h2 class="text-[20px] font-bold">{{ title }}</h2>
          <button
            type="button"
            class="grid size-8 cursor-pointer place-items-center rounded-full bg-bw-light focus-visible:outline-2 focus-visible:outline-bw-link"
            :aria-label="t('bw.common.close')"
            @click="close"
          >
            <BwIcon name="close" class="size-4" />
          </button>
        </div>
        <slot />
      </div>
    </div>
  </Transition>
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

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Keeps Tab inside the sheet, as a modal dialog should. */
function trap(event: KeyboardEvent) {
  const items = [
    ...(panel.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []),
  ];
  const first = items[0];
  const last = items.at(-1);
  if (!first || !last) {
    event.preventDefault();
    return;
  }
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === panel.value)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

watch(open, async (value) => {
  if (value) {
    opener = document.activeElement;
    await nextTick();
    panel.value?.focus();
  } else if (opener instanceof HTMLElement) {
    opener.focus();
  }
});
</script>

<style scoped>
.sheet-panel {
  animation: sheet-up 320ms cubic-bezier(0.32, 0.72, 0, 1);
}

@keyframes sheet-up {
  from {
    transform: translateY(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sheet-panel {
    animation: none;
  }
}
</style>
