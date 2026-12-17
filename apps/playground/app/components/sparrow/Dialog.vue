<template>
  <!-- A window-modal dialog: it covers Sparrow's window, not the page. -->
  <div
    class="absolute inset-0 z-40 grid place-items-center overflow-auto bg-black/12 p-4"
    @keydown.esc.stop.prevent="emit('close')"
  >
    <FocusScope trapped loop as-child @mount-auto-focus="focusFirst">
      <section
        ref="dialog"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        :aria-labelledby="titleId"
        :aria-describedby="header ? headerId : undefined"
        class="flex max-h-full w-full flex-col overflow-hidden rounded-[6px] bg-(--sp-bg) shadow-[0_0_0_1px_rgb(0_0_0/0.28),0_18px_48px_-8px_rgb(0_0_0/0.45)]"
        :style="{ maxWidth: `${width}px` }"
      >
        <div
          class="relative flex h-7 shrink-0 items-center justify-center border-b border-[#c4c4c4] bg-linear-to-b from-[#efefef] to-[#dddddd] px-10"
        >
          <h2 :id="titleId" class="truncate text-[12px] text-[#4a4a4a]">
            {{ title }}
          </h2>
          <button
            type="button"
            class="absolute top-1/2 right-1.5 grid size-5 -translate-y-1/2 place-items-center rounded-[3px] text-[#6b6b6b] hover:bg-black/8 hover:text-black focus-visible:outline-1 focus-visible:outline-(--sp-focus)"
            :aria-label="closeLabel"
            @click="emit('close')"
          >
            <SparrowIcon name="times" class="text-[11px]" />
          </button>
        </div>
        <div
          v-if="header || $slots.graphic"
          class="flex shrink-0 items-center gap-5 border-b border-(--sp-box-border) bg-[#f7f7f7] px-5 py-4"
        >
          <p
            :id="headerId"
            class="flex-1 text-[15px] leading-snug whitespace-pre-line"
          >
            {{ header }}
          </p>
          <slot name="graphic" />
        </div>
        <div class="min-h-0 flex-1 overflow-y-auto">
          <slot />
        </div>
        <div
          v-if="$slots.buttons"
          class="flex shrink-0 items-center justify-end gap-2.5 px-4 pt-2 pb-4"
        >
          <slot name="buttons" />
        </div>
      </section>
    </FocusScope>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string;
    header?: string;
    width?: number;
    closeLabel?: string;
  }>(),
  { closeLabel: "Close", header: "", width: 480 }
);
const emit = defineEmits<{ close: [] }>();
const titleId = useId();
const headerId = useId();
const dialog = useTemplateRef<HTMLElement>("dialog");

/** Focus starts in the first field, else on the default button, as on a desktop. */
function focusFirst(event: Event) {
  event.preventDefault();
  const target = dialog.value?.querySelector<HTMLElement>(
    "[data-autofocus], input:not([disabled]), textarea:not([readonly]), select:not([disabled]), .sp-btn-default:not(:disabled), .sp-btn:not(:disabled)"
  );
  (target ?? dialog.value)?.focus({ preventScroll: true });
}
</script>
