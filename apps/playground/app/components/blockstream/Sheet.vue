<template>
  <Transition
    enter-active-class="transition-opacity duration-200 ease-out"
    leave-active-class="transition-opacity duration-150 ease-out"
    enter-from-class="opacity-0"
    leave-to-class="opacity-0"
  >
    <div
      v-if="open"
      class="absolute inset-0 z-40 flex bg-[#181818]/80"
      :class="
        desktop ? 'items-center justify-center p-6' : 'flex-col justify-end'
      "
      @click.self="close"
      @keydown.esc.stop="close"
      @keydown.tab="modal && trap($event)"
    >
      <div
        ref="panel"
        role="dialog"
        :aria-modal="modal"
        :aria-labelledby="titleId"
        tabindex="-1"
        class="overflow-y-auto bg-[#262626] text-white outline-none"
        :class="
          desktop
            ? 'bs-dialog max-h-full w-full max-w-[440px] rounded-xl px-6 pt-5 pb-6 shadow-[0_24px_48px_-12px_rgb(0_0_0/0.6)]'
            : 'bs-sheet max-h-[88%] rounded-t-[24px] px-5 pt-2 pb-6'
        "
      >
        <div
          v-if="!desktop"
          aria-hidden="true"
          class="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25"
        />
        <div class="mb-4 flex items-center gap-3">
          <span v-if="!desktop" class="size-8 shrink-0" aria-hidden="true" />
          <h2
            :id="titleId"
            class="min-w-0 flex-1 text-[18px] font-bold"
            :class="desktop ? 'text-left' : 'text-center'"
          >
            {{ title }}
          </h2>
          <button
            type="button"
            class="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-white/70 transition-colors duration-100 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
            :aria-label="t('blockstream.common.close')"
            @click="close"
          >
            <BlockstreamIcon name="close" class="size-5" />
          </button>
        </div>
        <slot />
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
/**
 * A bottom sheet on the phone, a centred dialog on the computer. It stays
 * inside the app's window, so the rest of the playground (the Jade next
 * to it) stays usable.
 */
withDefaults(
  defineProps<{
    title: string;
    /**
     * False while the app waits on Jade: Tab and screen readers must
     * reach the device, which is outside the app on this page.
     */
    modal?: boolean;
  }>(),
  { modal: true }
);
const open = defineModel<boolean>("open", { required: true });
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");
const panel = useTemplateRef("panel");
const titleId = useId();
let opener: Element | null = null;

function close() {
  open.value = false;
  emit("close");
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

watch(
  open,
  async (value) => {
    if (value) {
      opener = document.activeElement;
      await nextTick();
      // A field marked for it takes focus, else the sheet itself.
      (
        panel.value?.querySelector<HTMLElement>("[data-autofocus]") ??
        panel.value
      )?.focus({ preventScroll: true });
    } else if (opener instanceof HTMLElement && opener.isConnected) {
      opener.focus({ preventScroll: true });
    }
  },
  { immediate: true }
);
</script>

<style scoped>
.bs-sheet {
  animation: bs-sheet-up 320ms cubic-bezier(0.32, 0.72, 0, 1);
}

.bs-dialog {
  animation: bs-dialog-in 200ms cubic-bezier(0.32, 0.72, 0, 1);
}

@keyframes bs-sheet-up {
  from {
    transform: translateY(100%);
  }
}

@keyframes bs-dialog-in {
  from {
    opacity: 0;
    transform: scale(0.97);
  }
}

@media (prefers-reduced-motion: reduce) {
  .bs-sheet,
  .bs-dialog {
    animation: none;
  }
}
</style>
