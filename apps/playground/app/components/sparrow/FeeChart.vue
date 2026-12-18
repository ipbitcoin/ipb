<template>
  <!-- Fee rates by target block, or the mempool's projected blocks. -->
  <div ref="box" class="relative" role="img" :aria-label="summary">
    <svg
      v-if="width > 0 && mode === 'target'"
      :width="width"
      :height="height"
      class="block overflow-visible text-[10px]"
      aria-hidden="true"
    >
      <line
        v-for="tick in yTicks"
        :key="tick"
        :x1="LEFT"
        :x2="width - RIGHT"
        :y1="y(tick)"
        :y2="y(tick)"
        stroke="#e3e3e3"
      />
      <text
        v-for="tick in yTicks"
        :key="`label-${tick}`"
        :x="LEFT - 5"
        :y="y(tick) + 3"
        text-anchor="end"
        fill="#6b6b6b"
      >
        {{ tick }}
      </text>
      <text
        v-for="(point, index) in rates"
        :key="`x-${index}`"
        :x="x(index)"
        :y="height - 2"
        text-anchor="middle"
        fill="#6b6b6b"
      >
        {{ point.label }}
      </text>
      <polyline
        :points="
          rates.map((point, index) => `${x(index)},${y(point.rate)}`).join(' ')
        "
        fill="none"
        stroke="rgb(105 108 119 / 0.6)"
        stroke-width="2"
      />
      <!-- The chosen target, as a line down from its rate. -->
      <line
        :x1="x(selected)"
        :x2="x(selected)"
        :y1="y(rates[selected]?.rate ?? 0)"
        :y2="height - BOTTOM"
        stroke="rgb(30 136 207 / 0.6)"
        stroke-width="2"
      />
    </svg>
    <div
      v-else-if="mode === 'range'"
      class="flex h-full items-end gap-1 border-b border-l border-[#b5b5b5] pl-1"
    >
      <div
        v-for="(block, index) in blocks"
        :key="index"
        class="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-0.5"
        :title="`Block ${index + 1}: ${block.feeMin.toFixed(1)}–${block.feeMax.toFixed(1)} sats/vB, ${(block.vsize / 1000).toFixed(0)} kvB`"
      >
        <span class="text-[10px] text-[#6b6b6b]">{{
          Math.ceil(block.feeMin)
        }}</span>
        <div
          class="w-full max-w-14 transition-colors duration-100"
          :class="
            block.feeMin <= rate
              ? 'bg-[rgb(30_136_207/0.6)]'
              : 'bg-[rgb(105_108_119/0.6)]'
          "
          :style="{
            height: `${Math.max(3, (block.vsize / maxBlockVsize) * 80)}%`,
          }"
        />
      </div>
      <p
        v-if="blocks.length === 0"
        class="grid h-full w-full place-items-center text-[#767676]"
      >
        Mempool is empty
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  mode: "target" | "range";
  /** Fee rate per target, for "target". */
  rates: { label: string; rate: number }[];
  selected: number;
  /** Projected blocks, for "range". */
  blocks: { feeMin: number; feeMax: number; vsize: number }[];
  maxBlockVsize: number;
  rate: number;
}>();

const LEFT = 30;
const RIGHT = 10;
const TOP = 8;
const BOTTOM = 16;

const box = useTemplateRef<HTMLDivElement>("box");
const width = ref(0);
const height = ref(0);
const observer = new ResizeObserver((entries) => {
  const rect = entries[0]?.contentRect;
  if (rect) {
    width.value = Math.floor(rect.width);
    height.value = Math.floor(rect.height);
  }
});
onMounted(() => {
  if (box.value) {
    observer.observe(box.value);
  }
});
onBeforeUnmount(() => observer.disconnect());

const top = computed(() =>
  Math.max(
    2,
    Math.ceil(Math.max(...props.rates.map((point) => point.rate)) * 1.2)
  )
);
const yTicks = computed(() => [0, Math.round(top.value / 2), top.value]);

function x(index: number) {
  const steps = Math.max(props.rates.length - 1, 1);
  return LEFT + (index / steps) * (width.value - LEFT - RIGHT);
}

function y(rate: number) {
  const plot = height.value - TOP - BOTTOM;
  return TOP + plot - (rate / top.value) * plot;
}

const summary = computed(() =>
  props.mode === "target"
    ? "Fee rate by target blocks chart"
    : "Projected mempool blocks chart"
);
</script>
