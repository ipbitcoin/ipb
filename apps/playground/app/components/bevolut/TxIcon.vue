<template>
  <span class="relative block shrink-0">
    <BevolutCoinIcon
      v-if="entry.kind === 'buy' || entry.kind === 'sell'"
      asset="btc"
      class="size-full"
    />
    <span
      v-else
      class="grid size-full place-items-center rounded-full text-white"
      :class="COLOURS[entry.kind]"
    >
      <BevolutIcon :name="ICONS[entry.kind]" class="size-[58%]" />
    </span>
    <span
      v-if="entry.pending || entry.failed"
      class="absolute -right-0.5 -bottom-0.5 grid size-[45%] place-items-center rounded-full bg-[#3a3a3e] text-white ring-2 ring-bv-card"
    >
      <BevolutIcon :name="entry.failed ? 'close' : 'clock'" class="size-3/4" />
    </span>
  </span>
</template>

<script setup lang="ts">
import type { BevolutEntry } from "~/composables/useBevolut";
import type { BevolutIcon } from "~/utils/bevolut";

defineProps<{ entry: BevolutEntry }>();

type Moved = Exclude<BevolutEntry["kind"], "buy" | "sell">;
const ICONS: Record<Moved, BevolutIcon> = {
  deposit: "back",
  topUp: "plus",
  withdrawal: "send",
};
const COLOURS: Record<Moved, string> = {
  deposit: "bg-[#1f9d74]",
  topUp: "bg-bv-blue",
  withdrawal: "bg-[#8b5cf6]",
};
</script>
