<template>
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="name === 'more' ? 3 : 2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path v-for="(d, index) in PATHS[name]" :key="index" :d="d" />
  </svg>
</template>

<script setup lang="ts">
const PATHS = {
  back: ["M15 18l-6-6 6-6"],
  bolt: ["M13 2L4 14h7l-1 8 9-12h-7l1-8z"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  chevron: ["M9 18l6-6-6-6"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
  close: ["M6 6l12 12", "M18 6L6 18"],
  coins: [
    "M8 10c3.3 0 6-1.3 6-3s-2.7-3-6-3-6 1.3-6 3 2.7 3 6 3z",
    "M2 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7",
    "M10 17.8c.6.1 1.3.2 2 .2 3.3 0 6-1.3 6-3v-4",
    "M14 11.5c2.3.3 4-.6 4-1.5",
    "M2 11v4c0 1.7 2.7 3 6 3",
  ],
  copy: [
    "M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z",
    "M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1",
  ],
  eye: [
    "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z",
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  ],
  eyeOff: [
    "M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.6 3.4",
    "M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6",
    "M9.9 9.9a3 3 0 0 0 4.2 4.2",
    "M3 3l18 18",
  ],
  freeze: [
    "M12 2v20",
    "M4.9 7l14.2 10",
    "M4.9 17L19.1 7",
    "M9 4l3 2 3-2",
    "M9 20l3-2 3 2",
  ],
  info: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 11v5", "M12 8h.01"],
  more: ["M5 12h.01", "M12 12h.01", "M19 12h.01"],
  paste: [
    "M9 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-3",
    "M9 3h6v3H9z",
  ],
  plus: ["M12 5v14", "M5 12h14"],
  receive: ["M17 7L7 17", "M7 9v8h8"],
  scan: [
    "M4 8V5a1 1 0 0 1 1-1h3",
    "M16 4h3a1 1 0 0 1 1 1v3",
    "M20 16v3a1 1 0 0 1-1 1h-3",
    "M8 20H5a1 1 0 0 1-1-1v-3",
    "M7 12h10",
  ],
  send: ["M7 17L17 7", "M9 7h8v8"],
  settings: [
    "M4 6h9",
    "M17 6h3",
    "M15 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    "M4 12h3",
    "M11 12h9",
    "M9 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    "M4 18h11",
    "M19 18h1",
    "M17 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  ],
  share: [
    "M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7",
    "M12 3v12",
    "M8 7l4-4 4 4",
  ],
  vault: ["M12 3l8 3v6c0 4.4-3.4 8.3-8 9-4.6-.7-8-4.6-8-9V6l8-3z", "M12 10v4"],
} as const;

export type BwIconName = keyof typeof PATHS;

defineProps<{ name: BwIconName }>();
</script>
