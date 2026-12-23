<template>
  <section class="flex shrink-0 flex-col" :aria-labelledby="headingId">
    <div
      class="mb-2 flex cursor-grab items-center gap-2 pr-1 pl-3 active:cursor-grabbing"
      draggable="true"
      :title="t('shell.dragHint')"
      @dragstart="drag.start(app, $event)"
      @dragend="drag.end()"
    >
      <h2
        :id="headingId"
        class="flex items-center gap-2 text-[13px] font-semibold text-neutral-950"
      >
        <PlayAppIcon :app="app" class="size-5" />
        {{ title }}
      </h2>
      <slot name="actions" />
      <button
        type="button"
        class="ml-auto grid size-7 shrink-0 cursor-pointer place-items-center rounded-full text-neutral-500 transition-colors duration-100 hover:bg-black/6 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-brand"
        :aria-label="t('shell.close', { app: title })"
        @click="emit('close')"
      >
        <IconClose class="size-3.5" />
      </button>
    </div>
    <PlayPhoneFrame :height="height" :dark="dark" :immersive="immersive">
      <slot />
    </PlayPhoneFrame>
  </section>
</template>

<script setup lang="ts">
import type { AppId } from "~/composables/usePlaygroundStore";

withDefaults(
  defineProps<{
    app: AppId;
    title: string;
    height: number;
    dark?: boolean;
    immersive?: boolean;
  }>(),
  { dark: false, immersive: false }
);
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
const drag = useWindowDrag();
const headingId = useId();
</script>
