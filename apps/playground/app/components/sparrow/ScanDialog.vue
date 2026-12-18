<template>
  <SparrowDialog title="Scan QR" :width="460" @close="dialogs.scan.close(null)">
    <div class="flex flex-col items-center gap-3 px-5 py-5">
      <div
        class="relative grid aspect-4/3 w-full place-items-center overflow-hidden bg-black"
      >
        <video
          ref="video"
          class="absolute inset-0 size-full object-cover"
          playsinline
          muted
        />
        <p
          v-if="problem"
          class="relative max-w-[18rem] text-center text-[13px] text-white/85"
        >
          {{ problem }}
        </p>
      </div>
      <p class="text-[12px] text-[#6b6b6b]">Hold a QR code up to the camera.</p>
    </div>
    <template #buttons>
      <button
        type="button"
        class="sp-btn sp-btn-default min-w-18"
        @click="dialogs.scan.close(null)"
      >
        Cancel
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
const { dialogs } = useSparrow();
const video = useTemplateRef<HTMLVideoElement>("video");
const scanner = useQrScanner(video, (text) => dialogs.scan.close(text));
const problem = computed(() => {
  if (scanner.problem.value === "unsupported") {
    return "No camera is available in this browser.";
  }
  return scanner.problem.value === "denied"
    ? "Camera access was denied. Allow it in the browser to scan."
    : "";
});
</script>
