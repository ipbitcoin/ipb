<template>
  <span
    aria-hidden="true"
    class="grid shrink-0 place-items-center overflow-hidden rounded-[22%]"
  >
    <!-- BlueWallet's own app icon (MIT). -->
    <img
      v-if="app === 'bluewallet'"
      src="/apps/bluewallet.png"
      alt=""
      draggable="false"
      class="size-full select-none"
    />
    <!-- Sparrow's own app icon (Apache-2.0). -->
    <img
      v-else-if="app === 'sparrow'"
      src="/apps/sparrow.png"
      alt=""
      draggable="false"
      class="size-full bg-white select-none"
    />
    <!-- Blockstream's own app icon and Jade emblem (trademarks of
         Blockstream, from its media kits). -->
    <img
      v-else-if="app === 'blockstream'"
      src="/apps/blockstream.png"
      alt=""
      draggable="false"
      class="size-full select-none"
    />
    <img
      v-else-if="app === 'jade'"
      src="/apps/jade.png"
      alt=""
      draggable="false"
      class="size-full select-none"
    />
    <!-- Bevolut, a made-up bank: a drawing of our own. -->
    <svg v-else-if="app === 'bevolut'" viewBox="0 0 48 48" class="size-full">
      <defs>
        <linearGradient :id="`${id}-bg`" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="#8b9bff" />
          <stop offset=".55" stop-color="#4a55e8" />
          <stop offset="1" stop-color="#1b1f6b" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" :fill="`url(#${id}-bg)`" />
      <path
        fill="none"
        stroke="white"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="4.5"
        d="M17 13v22h8.5a6 6 0 0 0 0-12H17h7a5 5 0 0 0 0-10z"
      />
    </svg>
    <!-- mempool's own mark. -->
    <MempoolLogo v-else-if="app === 'mempool'" mark-only class="size-full" />
    <!-- Faucet: a tap with a coin falling from it, in the institute's orange. -->
    <svg v-else-if="app === 'faucet'" viewBox="0 0 48 48" class="size-full">
      <defs>
        <linearGradient :id="`${id}-bg`" x1="0" y1="0" x2="0" y2="1">
          <stop stop-color="#ffb43a" />
          <stop offset="1" stop-color="#f28a00" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" :fill="`url(#${id}-bg)`" />
      <g fill="white" transform="translate(4 1)">
        <rect x="14" y="9" width="13" height="4" rx="2" />
        <rect x="18.5" y="12" width="4" height="5" />
        <path d="M9 17h17a7 7 0 0 1 7 7v3h-7v-3H9z" />
        <rect x="7" y="16" width="3" height="9" rx="1.5" />
        <circle cx="29.5" cy="36" r="5" />
      </g>
    </svg>
    <!-- Miner: an orange pickaxe on a dark tile. -->
    <svg v-else viewBox="0 0 48 48" class="size-full">
      <defs>
        <linearGradient :id="`${id}-bg`" x1="0" y1="0" x2="0" y2="1">
          <stop stop-color="#2a2a2e" />
          <stop offset="1" stop-color="#0b0b0d" />
        </linearGradient>
        <linearGradient :id="`${id}-head`" x1="0" y1="0" x2="0" y2="1">
          <stop stop-color="#ffbf4d" />
          <stop offset="1" stop-color="#f29500" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" :fill="`url(#${id}-bg)`" />
      <g transform="translate(-2 2)">
        <path
          d="M13.5 36.5L31 19"
          stroke="#e9e9ea"
          stroke-width="4"
          stroke-linecap="round"
        />
        <path
          d="M15 14.5c8.5-5 19-2 23.5 8.5c.5 1.2-.9 2.1-1.8 1.2C31.5 18.5 24 15.5 16.2 16.8c-1.3.2-2.3-1.6-1.2-2.3z"
          :fill="`url(#${id}-head)`"
        />
      </g>
    </svg>
  </span>
</template>

<script setup lang="ts">
import type { AppId } from "~/composables/usePlaygroundStore";

defineProps<{ app: AppId }>();
const id = useId();
</script>
