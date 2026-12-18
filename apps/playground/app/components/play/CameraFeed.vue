<template>
  <div class="relative size-full overflow-hidden bg-black">
    <video
      ref="video"
      class="absolute inset-0 size-full object-cover"
      playsinline
      muted
    />
    <p
      v-if="problem"
      class="absolute inset-0 grid place-items-center p-4 text-center text-[13px] text-white/85"
      role="status"
    >
      {{ problem }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { createUrDecoder, isUrText } from "~/utils/ur";

/**
 * The device's own camera, for a QR code on another screen or on paper.
 * Emits the frames once a code is whole: one text, or every part of an
 * animated UR, with progress while they come in.
 */
const props = defineProps<{ unsupported: string; denied: string }>();
const emit = defineEmits<{
  read: [parts: string[]];
  progress: [value: number];
}>();
const video = useTemplateRef<HTMLVideoElement>("video");

let decoder = createUrDecoder();
const parts: string[] = [];

const scanner = useQrScanner(video, (text) => {
  if (!isUrText(text)) {
    emit("read", [text]);
    return true;
  }
  if (!decoder.receive(text)) {
    // A part of another UR: start again from it.
    decoder = createUrDecoder();
    parts.length = 0;
    if (!decoder.receive(text)) {
      return false;
    }
  }
  parts.push(text);
  emit("progress", decoder.progress);
  if (decoder.result) {
    emit("read", [...parts]);
    return true;
  }
  return false;
});

const problem = computed(() => {
  if (scanner.problem.value === "unsupported") {
    return props.unsupported;
  }
  return scanner.problem.value === "denied" ? props.denied : "";
});
</script>
