<template>
  <section
    class="relative flex min-h-0 flex-col overflow-hidden rounded-2xl bg-white shadow-[0_0_0_1px_oklch(0_0_0/0.06),0_2px_4px_-1px_oklch(0_0_0/0.06),0_16px_32px_-12px_oklch(0_0_0/0.18)]"
    :aria-labelledby="headingId"
  >
    <header
      class="flex h-12 shrink-0 cursor-grab items-center gap-2.5 border-b border-black/6 pr-2 pl-3 active:cursor-grabbing"
      draggable="true"
      :title="t('shell.dragHint')"
      @dragstart="drag.start(app, $event)"
      @dragend="drag.end()"
    >
      <PlayAppIcon :app="app" class="size-6" />
      <h2
        :id="headingId"
        class="flex-1 truncate text-[14px] font-semibold tracking-[-0.01em] text-neutral-950"
      >
        {{ title }}
      </h2>
      <button
        type="button"
        class="grid size-8 cursor-pointer place-items-center rounded-full text-neutral-500 transition-colors duration-100 hover:bg-black/5 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-brand"
        :aria-label="t('shell.close', { app: title })"
        @click="emit('close')"
      >
        <IconClose class="size-4" />
      </button>
    </header>
    <div class="min-h-0 flex-1 overflow-y-auto">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { AppId } from "~/composables/usePlaygroundStore";

defineProps<{ app: AppId; title: string }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const drag = useWindowDrag();
const headingId = useId();
</script>
