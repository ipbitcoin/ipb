<template>
  <section
    :aria-label="t('mp.chain.label')"
    class="border-b border-(--mp-line)/60"
  >
    <!-- Row-reverse: the scroll origin is the right end, so blocks added
         far left (a fuller mempool) never shift what is on screen. -->
    <div
      ref="scroller"
      class="flex flex-row-reverse overflow-x-auto overscroll-x-contain"
    >
      <div
        v-if="overview"
        class="mx-auto flex w-max items-start px-6 pt-13 pb-5"
      >
        <ol
          :aria-label="t('mp.chain.projected')"
          class="flex min-w-[calc(50cqw-2.25rem)] items-start justify-end gap-7 pr-1"
        >
          <li
            v-for="block in projected"
            :key="block.index"
            class="flex shrink-0 flex-col items-center"
          >
            <MempoolCube :colors="block.colors" :fill="block.fill" mirrored>
              <template v-if="block.txCount > 0">
                <span class="text-xs font-semibold">
                  ~{{ rate(block.feeMedian) }} sat/vB
                </span>
                <span class="text-[10.5px] text-white/90">
                  {{ rate(block.feeMin) }} - {{ rate(block.feeMax) }} sat/vB
                </span>
              </template>
              <span v-else class="text-xs font-semibold">
                {{ t("mp.chain.empty") }}
              </span>
              <span class="mt-0.5 text-[15px] font-bold">
                {{ formatVbytes(block.vsize, locale) }}
              </span>
              <span class="text-[11px]">
                {{ txs(block.txCount) }}
              </span>
              <span class="text-[11px] font-medium">{{ block.eta }}</span>
            </MempoolCube>
            <span class="mt-2 h-4" aria-hidden="true" />
            <span
              aria-hidden="true"
              :class="[
                'mt-1.5 h-2.5 w-4 bg-white [clip-path:polygon(50%_0,100%_100%,0_100%)]',
                selected?.projected === block.index ? '' : 'invisible',
              ]"
            />
          </li>
        </ol>

        <div
          ref="divider"
          aria-hidden="true"
          class="mx-5 -mt-7 h-[10.25rem] shrink-0 border-l-2 border-dashed border-white/45 @2xl:h-[10.75rem]"
        />

        <TransitionGroup
          tag="ol"
          :aria-label="t('mp.chain.confirmed')"
          class="flex items-start gap-7 pl-1"
          enter-active-class="transition-[translate,opacity] duration-300 ease-out motion-reduce:transition-none"
          enter-from-class="-translate-x-10 opacity-0"
          move-class="transition-transform duration-300 ease-out motion-reduce:transition-none"
        >
          <li
            v-for="block in confirmed"
            :key="block.hash"
            class="flex shrink-0 flex-col items-center"
          >
            <MempoolLink
              :to="`/block/${block.height}`"
              class="group relative block"
              :aria-current="isSelected(block) ? 'true' : undefined"
            >
              <span
                class="absolute inset-x-0 -top-10 text-center text-[15px] font-semibold text-(--mp-link) group-hover:text-(--mp-link-hover) group-hover:underline"
              >
                {{ formatNumber(block.height, locale) }}
              </span>
              <MempoolCube :colors="MINED" :fill="block.fill">
                <template v-if="block.txCount > 1">
                  <span class="text-xs font-semibold">
                    ~{{ rate(block.feeMedian) }} sat/vB
                  </span>
                  <span class="text-[10.5px] text-white/90">
                    {{ rate(block.feeMin) }} - {{ rate(block.feeMax) }} sat/vB
                  </span>
                </template>
                <span v-else class="text-xs font-semibold">
                  {{ t("mp.chain.emptyBlock") }}
                </span>
                <span class="mt-0.5 text-[15px] font-bold">
                  {{ formatVbytes(block.vsize, locale) }}
                </span>
                <span class="text-[11px]">{{ txs(block.txCount) }}</span>
                <span class="text-[11px] font-medium">
                  {{ relativeTime(block.time, now, locale) }}
                </span>
              </MempoolCube>
            </MempoolLink>
            <span class="mt-2 h-4 text-xs leading-4 text-(--mp-muted)">
              {{ minedBy(block) }}
            </span>
            <span
              aria-hidden="true"
              :class="[
                'mt-1.5 h-2.5 w-4 bg-white [clip-path:polygon(50%_0,100%_100%,0_100%)]',
                isSelected(block) ? '' : 'invisible',
              ]"
            />
          </li>
        </TransitionGroup>
      </div>
      <div
        v-else
        class="h-[13.75rem] w-full @2xl:h-[14.5rem]"
        aria-hidden="true"
      />
    </div>
  </section>
</template>

<script lang="ts">
interface Stop {
  rate: number;
  hue: number;
}

/**
 * The playground's own fee scale, sat/vB to hue: green for cheap, then
 * yellow, orange and red, up to violet for the most expensive. Spaced on a
 * log scale, since fee rates span orders of magnitude.
 */
const STOPS: Stop[] = [
  { hue: 152, rate: 1 },
  { hue: 138, rate: 2 },
  { hue: 118, rate: 4 },
  { hue: 96, rate: 8 },
  { hue: 72, rate: 15 },
  { hue: 48, rate: 30 },
  { hue: 28, rate: 60 },
  { hue: 8, rate: 120 },
  { hue: -22, rate: 250 },
  { hue: -58, rate: 500 },
];

function feeHue(rate: number): number {
  let previous: Stop | undefined;
  for (const stop of STOPS) {
    if (rate <= stop.rate) {
      if (!previous) {
        return stop.hue;
      }
      const share =
        Math.log(rate / previous.rate) / Math.log(stop.rate / previous.rate);
      return previous.hue + (stop.hue - previous.hue) * share;
    }
    previous = stop;
  }
  return previous?.hue ?? 0;
}

/** A fee rate's colour; `lightness` is OKLCH lightness, 0 to 1. */
export function feeColor(rate: number, lightness = 0.5): string {
  const hue = (feeHue(rate) + 360) % 360;
  return `oklch(${lightness} 0.12 ${hue.toFixed(1)})`;
}

/** Face, top and side colours of a block cube paying `rate`. */
export function cubeColors(rate: number | null) {
  if (rate === null) {
    return {
      face: "linear-gradient(to bottom, #3d4573, #2f365e)",
      side: "#252b4d",
      top: "#4c5589",
    };
  }
  return {
    face: `linear-gradient(to bottom, ${feeColor(rate, 0.55)}, ${feeColor(rate, 0.42)})`,
    side: feeColor(rate, 0.34),
    top: feeColor(rate, 0.67),
  };
}
</script>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";

/**
 * The blockchain strip: projected mempool blocks on the left, a dashed
 * divider, then the latest confirmed blocks, newest first. `selected`
 * points a marker at a confirmed block (height or hash) or a projected one.
 */
const props = defineProps<{
  selected?: { height?: number; hash?: string; projected?: number } | null;
}>();

const { t, locale } = useI18n();
const now = useNow();
const { data: overview } = useLiveQuery(api.explorer.overview, () => ({}));

function rate(value: number): string {
  return formatNumber(value, locale.value, 0);
}

function txs(count: number): string {
  return t("mp.chain.txs", { n: formatNumber(count, locale.value) }, count);
}

function eta(index: number): string {
  const current = overview.value;
  if (!current) {
    return "";
  }
  if (current.paused) {
    return t("mp.chain.paused");
  }
  const at = current.nextBlockAt + index * current.meanIntervalSec * 1000;
  const minutes = (at - now.value) / 60_000;
  return minutes < 1
    ? t("mp.chain.soon")
    : t("mp.chain.in", { n: Math.round(minutes) });
}

const projected = computed(() => {
  const current = overview.value;
  if (!current) {
    return [];
  }
  const blocks: typeof current.projected =
    current.projected.length > 0
      ? current.projected
      : [
          {
            feeMax: 0,
            feeMedian: 0,
            feeMin: 0,
            fees: 0,
            full: false,
            txCount: 0,
            vsize: 0,
          },
        ];
  return blocks
    .map((block, index) => {
      const ratio = block.vsize / current.maxBlockVsize;
      const extra = ratio > 1 ? Math.ceil(ratio) : 0;
      return {
        ...block,
        colors: cubeColors(block.txCount > 0 ? block.feeMedian : null),
        eta:
          extra > 0
            ? t("mp.chain.more", { n: formatNumber(extra, locale.value) })
            : eta(index),
        fill: block.txCount > 0 ? Math.min(1, Math.max(ratio, 0.05)) : 0,
        index,
      };
    })
    .toReversed();
});

// Mined blocks are purple to blue, filled as far as the block is full; fee
// colours are for the projected blocks only, as on the real site.
const MINED = {
  face: "linear-gradient(to bottom, #9339f4, #105fb0)",
  side: "#0d4c8c",
  top: "#9339f4",
};

const confirmed = computed(() =>
  (overview.value?.blocks ?? []).map((block) => ({
    ...block,
    fill: Math.min(
      1,
      Math.max(block.vsize / (overview.value?.maxBlockVsize ?? 1), 0.05)
    ),
  }))
);

function isSelected(block: { height: number; hash: string }): boolean {
  const target = props.selected;
  return (
    target?.height === block.height ||
    (target?.hash !== undefined && target.hash === block.hash)
  );
}

function minedBy(block: { height: number; miners: number }): string {
  if (block.height === 0) {
    return t("mp.chain.genesis");
  }
  return block.miners > 0
    ? t(
        "mp.chain.miners",
        { n: formatNumber(block.miners, locale.value) },
        block.miners
      )
    : t("mp.chain.faucet");
}

// Open with the divider in the middle, as the real site does.
const scroller = useTemplateRef<HTMLElement>("scroller");
const divider = useTemplateRef<HTMLElement>("divider");
let centered = false;

function center() {
  const box = scroller.value;
  const line = divider.value;
  if (!box || !line) {
    return;
  }
  const boxRect = box.getBoundingClientRect();
  const lineRect = line.getBoundingClientRect();
  box.scrollLeft +=
    lineRect.left + lineRect.width / 2 - (boxRect.left + boxRect.width / 2);
  centered = true;
}

watch(
  () => overview.value !== undefined && overview.value !== null,
  async (ready) => {
    if (ready && !centered) {
      await nextTick();
      center();
    }
  },
  { immediate: true }
);
</script>
