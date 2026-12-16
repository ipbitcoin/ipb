<template>
  <ul class="grid gap-3 sm:grid-cols-2">
    <li v-for="app in APP_IDS" :key="app">
      <button
        type="button"
        class="group flex w-full cursor-pointer items-start gap-3.5 rounded-2xl bg-white p-4 text-left shadow-border transition-[box-shadow,scale] duration-150 ease-out hover:shadow-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-safe:active:scale-[0.98]"
        @click="emit('pick', app)"
      >
        <PlayAppIcon
          :app="app"
          class="size-11 shadow-[0_0_0_1px_oklch(0_0_0/0.08)]"
        />
        <span class="min-w-0 flex-1">
          <span
            class="block text-[15px] font-semibold tracking-[-0.01em] text-neutral-950"
            >{{ t(`apps.${app}.name`) }}</span
          >
          <span
            class="mt-0.5 block text-[13px] leading-snug text-pretty text-neutral-600"
            >{{ t(`apps.${app}.description`) }}</span
          >
        </span>
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { APP_IDS } from "~/composables/usePlaygroundStore";
import type { AppId } from "~/composables/usePlaygroundStore";

const emit = defineEmits<{ pick: [app: AppId] }>();
const { t } = useI18n();
</script>
