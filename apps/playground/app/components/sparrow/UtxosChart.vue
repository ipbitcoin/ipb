<template>
  <!-- The largest UTXOs as bars, the picked ones highlighted, as in Sparrow. -->
  <div class="flex flex-col" role="img" :aria-label="summary">
    <div
      class="flex min-h-0 flex-1 items-end gap-[3px] border-b border-l border-[#b5b5b5] pl-1"
    >
      <div
        v-for="bar in bars"
        :key="bar.id"
        class="flex h-full min-w-0 flex-1 flex-col justify-end"
        :title="`${bar.label}: ${withUnit(bar.value, unit)}`"
      >
        <div
          class="w-full max-w-12 self-center transition-colors duration-100"
          :class="
            bar.selected
              ? 'bg-[rgb(30_136_207/0.6)]'
              : 'bg-[rgb(105_108_119/0.6)]'
          "
          :style="{ height: `${Math.max(2, (bar.value / max) * 100)}%` }"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  bars: { id: string; label: string; value: number; selected: boolean }[];
  unit: "btc" | "sats";
}>();

const { withUnit } = useSparrowFormat();

const max = computed(() => Math.max(1, ...props.bars.map((bar) => bar.value)));

const summary = computed(() =>
  props.bars.length > 0
    ? `UTXO values chart, largest ${props.bars.length}`
    : "UTXO values chart, empty"
);
</script>
