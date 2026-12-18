<template>
  <SparrowDialog :title="title" :width="ur ? 520 : 420" @close="close">
    <div class="flex flex-col items-center gap-4 px-6 py-6">
      <!-- An SVG that uqr draws from the text: no user markup. A UR too
           long for one code animates through its parts. -->
      <div
        class="size-[300px] bg-white p-4 shadow-[0_0_10px_rgb(0_0_0/0.5)] [&>svg]:size-full"
        :class="ur && 'size-[400px]'"
        role="img"
        :aria-label="
          ur
            ? `Animated QR code, part ${frames.index.value + 1} of ${frames.count.value}`
            : `QR code: ${text}`
        "
        v-html="frames.svg.value"
      />
      <p
        v-if="!ur"
        class="sp-mono max-w-full text-center text-[12px] break-all text-[#555]"
      >
        {{ text }}
      </p>
      <p v-else class="text-[12px] text-[#6b6b6b]" :lang="locale">
        {{ t("sparrow.qrHint") }}
      </p>
    </div>
    <template #buttons>
      <select
        v-if="ur"
        v-model="sparrow.qrDensity.value"
        class="sp-select mr-auto w-[150px]"
        aria-label="Change Density"
      >
        <option value="low">Low Density</option>
        <option value="medium">Medium Density</option>
        <option value="high">High Density</option>
      </select>
      <button
        type="button"
        class="sp-btn min-w-18"
        :class="!ur && 'sp-btn-default'"
        @click="close"
      >
        Close
      </button>
      <button
        v-if="ur"
        type="button"
        class="sp-btn sp-btn-default"
        @click="dialogs.qr.close('scan')"
      >
        <SparrowIcon name="camera" class="text-[11px]" />
        Scan QR
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
import type { Ur } from "~/utils/ur";

const props = defineProps<{ title: string; text: string; ur?: Ur | null }>();
const { t, locale } = useI18n();
const sparrow = useSparrow();
const { dialogs } = sparrow;

// The same frames the playground's cameras see (useSparrow shows them).
const frames = useQrFrames(
  () => (props.ur ? sparrow.qrParts(props.ur) : [props.text]),
  { interval: 200 }
);

function close() {
  dialogs.qr.close(null);
}
</script>
