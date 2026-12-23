<template>
  <nav
    :aria-label="t('shell.apps')"
    class="flex w-[88px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-black/6 bg-white py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
  >
    <button
      v-for="app in APP_IDS"
      :key="app"
      type="button"
      class="group relative flex w-[76px] shrink-0 cursor-pointer flex-col items-center gap-1.5 rounded-xl px-1 py-2 transition-colors duration-150 ease-out hover:bg-black/4 focus-visible:outline-2 focus-visible:outline-brand"
      :aria-pressed="isOpen(app)"
      @click="emit('pick', app)"
    >
      <PlayAppIcon
        :app="app"
        class="size-11 shadow-[0_0_0_1px_oklch(0_0_0/0.08),0_2px_6px_-2px_oklch(0_0_0/0.25)] transition-transform duration-150 ease-out motion-safe:group-active:scale-[0.94]"
      />
      <span
        class="max-w-full truncate text-[11px] font-medium text-neutral-700"
        >{{ t(`apps.${app}.name`) }}</span
      >
      <span
        class="absolute top-1/2 -left-1.5 h-5 w-1 -translate-y-1/2 rounded-full bg-brand transition-[opacity,scale] duration-200 ease-out"
        :class="isOpen(app) ? 'opacity-100' : 'scale-y-0 opacity-0'"
        aria-hidden="true"
      />
    </button>
  </nav>
</template>

<script setup lang="ts">
import { APP_IDS } from "~/composables/usePlaygroundStore";
import type { AppId } from "~/composables/usePlaygroundStore";

const emit = defineEmits<{ pick: [app: AppId] }>();
const { t } = useI18n();
const { isOpen } = useShell();
</script>
