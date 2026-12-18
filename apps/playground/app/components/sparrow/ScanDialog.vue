<template>
  <SparrowDialog
    title="Scan QR Code"
    :width="560"
    @close="dialogs.scan.close(null)"
  >
    <div class="flex flex-col gap-3 px-5 pt-5 pb-2">
      <!-- What the camera sees: another app's QR code on this page, or
           the device's own camera. -->
      <div
        class="relative grid aspect-4/3 w-full place-items-center overflow-hidden border border-[#a9a9a9] bg-[#1d1d1d]"
      >
        <PlayCameraFeed
          v-if="source === CAMERA"
          :unsupported="'No camera is available in this browser.'"
          :denied="'Camera access was denied. Allow it in the browser to scan.'"
          @progress="cameraProgress = $event"
          @read="dialogs.scan.close($event)"
        />
        <template v-else-if="target">
          <div
            class="size-[62%] bg-white p-3 [&>svg]:size-full"
            role="img"
            :aria-label="`${appName(target.app)}: ${target.label}`"
            v-html="frames.svg.value"
          />
          <span
            class="absolute top-2 left-2 rounded-[3px] bg-black/55 px-2 py-0.5 text-[12px] text-white"
          >
            {{ appName(target.app) }} · {{ target.label }}
          </span>
        </template>
        <p
          v-else
          class="max-w-[22rem] px-4 text-center text-[13px] text-white/85"
          :lang="locale"
        >
          {{ t("sparrow.nothingInView") }}
        </p>
      </div>
      <div
        class="h-[18px] overflow-hidden rounded-[3px] border border-[#b5b5b5] bg-linear-to-b from-[#e9e9e9] to-white"
        role="progressbar"
        aria-label="Scan progress"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(progress * 100)"
      >
        <div
          class="h-full bg-(--sp-accent) transition-[width] duration-150"
          :style="{ width: `${progress * 100}%` }"
        />
      </div>
      <p class="text-[12px] text-[#6b6b6b]" :lang="locale">
        {{ t("sparrow.scanHint") }}
      </p>
    </div>
    <template #buttons>
      <select
        v-model="source"
        class="sp-select mr-1 w-[220px]"
        aria-label="Camera"
      >
        <option v-for="qr in aim.visible.value" :key="qr.id" :value="qr.id">
          {{ appName(qr.app) }} · {{ qr.label }}
        </option>
        <option :value="CAMERA">Default Camera</option>
      </select>
      <select
        class="sp-select mr-auto w-[90px]"
        aria-label="Resolution"
        disabled
      >
        <option>720p</option>
      </select>
      <button
        type="button"
        class="sp-btn sp-btn-default min-w-18"
        @click="dialogs.scan.close(null)"
      >
        Close
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
import type { AppId } from "~/composables/usePlaygroundStore";

const { t, locale } = useI18n();
const { dialogs } = useSparrow();
const aim = useQrAim("sparrow");

const CAMERA = "camera";
/** A QR code on the board, by id, or the device's camera. */
const source = ref(aim.aimed.value?.id ?? CAMERA);
const cameraProgress = ref(0);

const target = computed(() =>
  aim.visible.value.find((qr) => qr.id === source.value)
);
const frames = useQrFrames(() => target.value?.parts ?? [], {
  interval: 200,
});
const progress = computed(() =>
  source.value === CAMERA ? cameraProgress.value : aim.progress.value
);

function appName(app: AppId): string {
  return t(`apps.${app}.name`);
}

// Aimed at a code, the camera reads it frame by frame, then closes with it.
watch(
  () => target.value?.id,
  async (id) => {
    aim.stop();
    if (!id) {
      return;
    }
    aim.aimAt(id);
    const parts = await aim.read();
    if (parts && target.value?.id === id) {
      dialogs.scan.close(parts);
    }
  },
  { immediate: true }
);
</script>
