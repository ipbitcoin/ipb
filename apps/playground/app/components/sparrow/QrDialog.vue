<template>
  <SparrowDialog :title="title" :width="420" @close="dialogs.qr.close(null)">
    <div class="flex flex-col items-center gap-4 px-6 py-6">
      <!-- An SVG that uqr draws from the text: no user markup. -->
      <div
        class="size-[300px] bg-white p-4 shadow-[0_0_10px_rgb(0_0_0/0.5)] [&>svg]:size-full"
        role="img"
        :aria-label="`QR code: ${text}`"
        v-html="svg"
      />
      <p
        class="sp-mono max-w-full text-center text-[12px] break-all text-[#555]"
      >
        {{ text }}
      </p>
    </div>
    <template #buttons>
      <button
        type="button"
        class="sp-btn sp-btn-default min-w-18"
        @click="dialogs.qr.close(null)"
      >
        Close
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
import { renderSVG } from "uqr";

const props = defineProps<{ title: string; text: string }>();
const { dialogs } = useSparrow();
const svg = computed(() => renderSVG(props.text, { border: 0 }));
</script>
