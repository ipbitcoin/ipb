<template>
  <JadeQr :text="frames.text.value" :max="max" :label="label" />
</template>

<script setup lang="ts">
/** The frames of an animated (BC-UR) QR code, one after another. */
const props = withDefaults(
  defineProps<{
    parts: string[];
    interval?: number;
    max?: number;
    label?: string;
  }>(),
  { interval: 400, label: "QR code", max: 165 }
);

const frames = useQrFrames(() => props.parts, { interval: props.interval });
</script>
