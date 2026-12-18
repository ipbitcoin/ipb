<template>
  <div class="relative" :class="brackets && 'p-3'">
    <template v-if="brackets">
      <span
        v-for="corner in CORNERS"
        :key="corner"
        aria-hidden="true"
        class="absolute size-9 border-[#00BCFF]"
        :class="corner"
      />
    </template>
    <!-- An SVG that uqr draws from the text: no user markup. An animated
         UR steps through its parts. -->
    <div
      class="rounded-lg bg-white p-3 [&>svg]:size-full"
      role="img"
      :aria-label="label"
      v-html="frames.svg.value"
    />
  </div>
</template>

<script setup lang="ts">
/** A QR code on white, with the app's cyan corner brackets if asked. */
const props = withDefaults(
  defineProps<{ parts: string[]; label: string; brackets?: boolean }>(),
  { brackets: false }
);

const CORNERS = [
  "top-0 left-0 rounded-tl-xl border-t-4 border-l-4",
  "top-0 right-0 rounded-tr-xl border-t-4 border-r-4",
  "bottom-0 left-0 rounded-bl-xl border-b-4 border-l-4",
  "right-0 bottom-0 rounded-br-xl border-r-4 border-b-4",
];

const frames = useQrFrames(() => props.parts, { interval: 220 });
</script>
