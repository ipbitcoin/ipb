<template>
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="16" :fill="COLOURS[asset]" />
    <path
      v-if="asset === 'bitcoin'"
      fill="white"
      d="M21.6 14.1c.3-2-1.2-3-3.3-3.8l.7-2.7-1.6-.4-.7 2.6-1.3-.3.7-2.6-1.7-.4-.6 2.7-1-.2-2.3-.6-.4 1.7s1.2.3 1.2.3c.7.2.8.6.8 1l-1.9 7.4c-.1.2-.3.5-.8.4 0 0-1.2-.3-1.2-.3l-.8 1.9 2.2.5 1.2.3-.7 2.7 1.6.4.7-2.7 1.3.3-.7 2.7 1.7.4.7-2.7c2.8.5 4.9.3 5.8-2.2.7-2-.1-3.2-1.5-3.9 1.1-.3 1.9-1 2.1-2.5zm-3.8 5.3c-.5 2-3.9.9-5 .6l.9-3.5c1.1.3 4.6.8 4.1 2.9zm.5-5.3c-.5 1.8-3.3.9-4.2.7l.8-3.2c.9.2 3.9.7 3.4 2.5z"
    />
    <path
      v-else-if="asset === 'liquid'"
      fill="none"
      stroke="white"
      stroke-width="2"
      stroke-linejoin="round"
      d="M16 8s6 6.4 6 10.5a6 6 0 0 1-12 0C10 14.4 16 8 16 8z"
    />
    <path v-else fill="white" d="M17.5 6.5 9.5 17.5h5.5l-1 8 8-11h-5.5z" />
  </svg>
</template>

<script setup lang="ts">
/** The coin icons: Bitcoin orange, Liquid teal, Lightning yellow. */
defineProps<{ asset: "bitcoin" | "liquid" | "lightning" }>();

const COLOURS = {
  bitcoin: "#FE8E02",
  lightning: "#DFB316",
  liquid: "#46BEAE",
} as const;
</script>
