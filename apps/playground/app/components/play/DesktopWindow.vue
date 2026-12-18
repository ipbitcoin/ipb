<template>
  <section
    class="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-[10px] bg-[#ececec] shadow-[0_0_0_1px_oklch(0_0_0/0.22),0_24px_48px_-20px_oklch(0_0_0/0.4)]"
    :aria-labelledby="headingId"
  >
    <div
      class="relative flex h-9 shrink-0 cursor-grab items-center gap-3 border-b border-[#c2c2c2] bg-linear-to-b from-[#ebebeb] to-[#d5d5d5] px-3 active:cursor-grabbing"
      draggable="true"
      :title="t('shell.dragHint')"
      @dragstart="drag.start(app, $event)"
      @dragend="drag.end()"
    >
      <div class="group flex gap-1.5">
        <!-- The red light closes the window; a wider hit area around it. -->
        <button
          type="button"
          class="relative grid size-3 cursor-pointer place-items-center rounded-full bg-[#ff5f57] text-[#4d0000] shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.15)] before:absolute before:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          :aria-label="t('shell.close', { app: name })"
          :title="t('shell.close', { app: name })"
          @click="emit('close')"
        >
          <IconClose
            class="size-2 opacity-0 transition-opacity duration-100 group-hover:opacity-100 group-focus-within:opacity-100"
          />
        </button>
        <span
          class="size-3 rounded-full bg-[#febc2e] shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.15)]"
          aria-hidden="true"
        />
        <span
          class="size-3 rounded-full bg-[#28c840] shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.15)]"
          aria-hidden="true"
        />
      </div>
      <h2
        :id="headingId"
        class="pointer-events-none absolute inset-x-24 flex items-center justify-center gap-1.5 truncate text-center text-[13px] font-medium text-[#3d3d3d]"
      >
        <PlayAppIcon :app="app" class="size-4 rounded-[4px]" />
        {{ title }}
      </h2>
      <div class="ml-auto flex items-center">
        <slot name="actions" />
      </div>
    </div>
    <div class="relative min-h-0 flex-1">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { AppId } from "~/composables/usePlaygroundStore";

/** A desktop app's window, with the title bar of the computer it runs on. */
defineProps<{ app: AppId; name: string; title: string }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const drag = useWindowDrag();
const headingId = useId();
</script>
