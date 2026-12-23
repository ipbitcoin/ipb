<template>
  <!-- The phone keeps a real phone's 390 × 844 screen and scales as a whole. -->
  <div
    class="shrink-0"
    :style="{
      height: `${height}px`,
      width: `${Math.round(FRAME_WIDTH * scale)}px`,
    }"
  >
    <div
      class="relative flex origin-top-left flex-col rounded-[48px] bg-neutral-950 p-[11px] shadow-[0_0_0_1px_oklch(0_0_0/0.4),0_30px_60px_-20px_oklch(0_0_0/0.45),inset_0_0_0_2px_oklch(1_0_0/0.08)]"
      :style="{
        height: `${FRAME_HEIGHT}px`,
        transform: `scale(${scale})`,
        width: `${FRAME_WIDTH}px`,
      }"
    >
      <div
        class="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[38px]"
        :class="[
          dark ? 'bg-[#101115]' : 'bg-white',
          // The app draws under the bars, and keeps clear of them itself.
          immersive ? '[--phone-bottom:24px] [--phone-top:44px]' : '',
        ]"
      >
        <!-- Status bar and dynamic island, for the phone illusion only. -->
        <div
          class="flex h-11 shrink-0 items-center justify-between px-7 font-system text-[14px] font-semibold"
          :class="[
            dark ? 'text-white' : 'text-neutral-950',
            immersive
              ? 'pointer-events-none absolute inset-x-0 top-0 z-50'
              : 'relative',
          ]"
          aria-hidden="true"
        >
          <span class="tabular-nums">{{ clock }}</span>
          <span
            class="absolute top-2.5 left-1/2 h-[26px] w-[92px] -translate-x-1/2 rounded-full bg-neutral-950"
          />
          <span class="flex items-center gap-1.5">
            <svg viewBox="0 0 18 12" class="h-[11px]">
              <path
                d="M1 9h2v3H1zM5 7h2v5H5zM9 4h2v8H9zM13 1h2v11h-2z"
                fill="currentColor"
              />
            </svg>
            <svg viewBox="0 0 26 12" class="h-[12px]">
              <rect
                x=".5"
                y=".5"
                width="22"
                height="11"
                rx="3"
                fill="none"
                stroke="currentColor"
                opacity=".4"
              />
              <rect
                x="2"
                y="2"
                width="17"
                height="8"
                rx="1.8"
                fill="currentColor"
              />
              <path
                d="M24 4v4c.8-.3 1.3-1 1.3-2s-.5-1.7-1.3-2z"
                fill="currentColor"
                opacity=".4"
              />
            </svg>
          </span>
        </div>
        <div class="relative min-h-0 flex-1">
          <slot />
        </div>
        <div
          class="flex h-6 shrink-0 items-center justify-center"
          :class="
            immersive
              ? 'pointer-events-none absolute inset-x-0 bottom-0 z-50'
              : ''
          "
          aria-hidden="true"
        >
          <span
            class="h-[5px] w-[134px] rounded-full"
            :class="dark ? 'bg-white' : 'bg-neutral-950'"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/** A 390 × 844 screen inside an 11 px bezel. */
const FRAME_WIDTH = 412;
const FRAME_HEIGHT = 866;

const props = withDefaults(
  defineProps<{
    height?: number;
    /** A dark app: dark bars, white status glyphs and home indicator. */
    dark?: boolean;
    /** The app fills the screen, behind the status bar and home indicator. */
    immersive?: boolean;
  }>(),
  { dark: false, height: FRAME_HEIGHT, immersive: false }
);
const scale = computed(() => props.height / FRAME_HEIGHT);
const now = useNow();
const clock = computed(() => {
  const date = new Date(now.value);
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;
});
</script>
