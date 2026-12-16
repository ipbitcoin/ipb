<template>
  <span
    aria-hidden="true"
    class="grid shrink-0 place-items-center overflow-hidden rounded-[22%]"
    :class="BACKGROUND[app]"
  >
    <!-- BlueWallet: a wallet over a blue gradient. -->
    <svg
      v-if="app === 'bluewallet'"
      viewBox="0 0 48 48"
      class="size-[62%]"
      fill="none"
    >
      <rect x="7" y="12" width="34" height="25" rx="5" fill="white" />
      <path
        d="M11 12l20-6a3 3 0 0 1 3.7 2.1L35.6 12"
        stroke="white"
        stroke-width="3"
        stroke-linejoin="round"
      />
      <rect x="29" y="21" width="12" height="8" rx="3" fill="#3b73d4" />
      <circle cx="33.5" cy="25" r="1.6" fill="white" />
    </svg>
    <!-- mempool: three stacked blocks. -->
    <svg v-else-if="app === 'mempool'" viewBox="0 0 48 48" class="size-[64%]">
      <rect x="8" y="27" width="13" height="13" rx="2" fill="#9339f4" />
      <rect x="18" y="17" width="13" height="13" rx="2" fill="#5d8aff" />
      <rect x="28" y="7" width="13" height="13" rx="2" fill="#2fd7a0" />
    </svg>
    <!-- Faucet: a drop, in the institute's orange. -->
    <svg v-else-if="app === 'faucet'" viewBox="0 0 48 48" class="size-[56%]">
      <path
        d="M24 6c6 8.5 11 14.6 11 21a11 11 0 0 1-22 0c0-6.4 5-12.5 11-21z"
        fill="#0a0a0a"
      />
      <path
        d="M19.5 28a4.5 4.5 0 0 0 4.5 4.5"
        stroke="#f29500"
        stroke-width="2.5"
        stroke-linecap="round"
        fill="none"
      />
    </svg>
    <!-- Miner: a pickaxe over a block. -->
    <svg v-else viewBox="0 0 48 48" class="size-[60%]" fill="none">
      <rect x="9" y="27" width="13" height="13" rx="2" fill="#f29500" />
      <path
        d="M17 33L37 13"
        stroke="white"
        stroke-width="3.5"
        stroke-linecap="round"
      />
      <path
        d="M26 9c5-1.5 10 0 14 4.5M40 9c1.5 5 0 10-4.5 14"
        stroke="white"
        stroke-width="3.5"
        stroke-linecap="round"
      />
    </svg>
  </span>
</template>

<script setup lang="ts">
import type { AppId } from "~/composables/usePlaygroundStore";

const BACKGROUND: Record<AppId, string> = {
  bluewallet: "bg-linear-to-br from-[#68bbe1] to-[#3b73d4]",
  faucet: "bg-brand",
  mempool: "bg-[#1b1d36]",
  miner: "bg-neutral-950",
};

defineProps<{ app: AppId }>();
</script>
