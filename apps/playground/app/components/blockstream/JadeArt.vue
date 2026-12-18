<template>
  <!-- A line drawing of a Jade Plus: white outline, dark blue screen. -->
  <svg viewBox="0 0 160 200" fill="none" aria-hidden="true">
    <rect
      x="22"
      y="18"
      width="116"
      height="168"
      rx="20"
      :stroke="light ? '#0A0A0A' : 'white'"
      stroke-width="2.5"
    />
    <rect
      x="52"
      y="9"
      width="16"
      height="9"
      rx="3"
      :fill="light ? '#0A0A0A' : 'white'"
    />
    <rect
      x="92"
      y="9"
      width="16"
      height="9"
      rx="3"
      :fill="light ? '#0A0A0A' : 'white'"
    />
    <rect
      x="36"
      y="36"
      width="88"
      height="96"
      rx="8"
      fill="#0b2740"
      :stroke="light ? '#0A0A0A' : 'white'"
      stroke-width="2"
    />
    <path
      d="M56 70h48M56 84h48M56 98h30"
      stroke="#00BCFF"
      stroke-width="3"
      stroke-linecap="round"
      opacity="0.85"
    />
    <circle
      cx="80"
      cy="158"
      r="13"
      :stroke="light ? '#0A0A0A' : 'white'"
      stroke-width="2.5"
    />
  </svg>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ light?: boolean }>(), { light: false });
</script>
