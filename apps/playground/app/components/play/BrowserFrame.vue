<template>
  <section
    class="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-[#1d1f31] shadow-[0_0_0_1px_oklch(0_0_0/0.25),0_24px_48px_-20px_oklch(0_0_0/0.4)]"
    :aria-label="title"
  >
    <div
      class="flex h-11 shrink-0 cursor-grab items-center gap-3 bg-[#2b2d40] px-3 active:cursor-grabbing"
      draggable="true"
      :title="t('shell.dragHint')"
      @dragstart="drag.start('mempool', $event)"
      @dragend="drag.end()"
    >
      <div class="flex gap-1.5" aria-hidden="true">
        <span class="size-3 rounded-full bg-[#ff5f57]" />
        <span class="size-3 rounded-full bg-[#febc2e]" />
        <span class="size-3 rounded-full bg-[#28c840]" />
      </div>
      <div
        class="flex min-w-0 flex-1 items-center gap-2 rounded-md bg-[#1d1f31] px-3 py-1.5 font-mono text-[12px] text-white/75"
      >
        <svg
          viewBox="0 0 16 16"
          class="size-3 shrink-0 text-white/50"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            d="M8 1a3.5 3.5 0 0 0-3.5 3.5V6H4a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-.5V4.5A3.5 3.5 0 0 0 8 1zm2 5H6V4.5a2 2 0 1 1 4 0z"
          />
        </svg>
        <span class="truncate">{{ url }}</span>
      </div>
      <button
        type="button"
        class="grid size-7 cursor-pointer place-items-center rounded-md text-white/60 transition-colors duration-100 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-brand"
        :aria-label="t('shell.close', { app: title })"
        @click="emit('close')"
      >
        <IconClose class="size-4" />
      </button>
    </div>
    <div class="relative min-h-0 flex-1">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{ title: string; url: string }>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const drag = useWindowDrag();
</script>
