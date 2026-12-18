<template>
  <SparrowDialog
    :title="title"
    :header="header"
    :width="460"
    @close="dialogs.alert.close(null)"
  >
    <template #graphic>
      <SparrowIcon
        :name="GLYPHS[kind]"
        class="text-[34px]"
        :class="COLOURS[kind]"
      />
    </template>
    <p class="px-5 py-4 leading-relaxed whitespace-pre-line">{{ text }}</p>
    <template #buttons>
      <button
        v-if="kind === 'confirm' || cancel"
        type="button"
        class="sp-btn"
        @click="dialogs.alert.close(null)"
      >
        {{ cancel ?? "Cancel" }}
      </button>
      <button
        type="button"
        class="sp-btn sp-btn-default min-w-18"
        @click="dialogs.alert.close(true)"
      >
        {{ confirm ?? "OK" }}
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
import type { AlertProps } from "~/composables/useSparrow";

defineProps<AlertProps>();
const { dialogs } = useSparrow();

const GLYPHS = {
  confirm: "help",
  error: "error",
  info: "info",
  warning: "warning",
} as const;

const COLOURS = {
  confirm: "text-[#3b7cc9]",
  error: "text-(--sp-red)",
  info: "text-[#3b7cc9]",
  warning: "text-[#e8b500]",
} as const;
</script>
