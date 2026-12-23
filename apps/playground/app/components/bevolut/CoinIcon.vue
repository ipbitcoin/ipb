<template>
  <!-- A currency's round icon: the EU's stars, or bitcoin's coin. -->
  <svg viewBox="0 0 32 32" aria-hidden="true" class="shrink-0">
    <template v-if="asset === 'eur'">
      <circle cx="16" cy="16" r="16" fill="#0b3fae" />
      <circle
        v-for="star in 12"
        :key="star"
        :cx="16 + 9.5 * Math.sin((star * Math.PI) / 6)"
        :cy="16 - 9.5 * Math.cos((star * Math.PI) / 6)"
        r="1.35"
        fill="#ffd429"
      />
    </template>
    <template v-else>
      <circle cx="16" cy="16" r="16" fill="#f7931a" />
      <g
        transform="rotate(12 16 16)"
        fill="none"
        stroke="white"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2.3"
      >
        <path d="M13 10v12M11 10h6.6a3 3 0 0 1 0 6H13h5.2a3 3 0 0 1 0 6H11" />
        <path d="M14.5 7.5V10M17.5 7.5V10M14.5 22v2.5M17.5 22v2.5" />
      </g>
    </template>
  </svg>
</template>

<script setup lang="ts">
defineProps<{ asset: "eur" | "btc" }>();
</script>
