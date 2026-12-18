<template>
  <div
    ref="track"
    class="relative h-[56px] w-full overflow-hidden rounded-full bg-[#00BCFF]/15 select-none"
    :class="disabled && 'opacity-50'"
  >
    <div
      class="absolute inset-y-0 left-0 rounded-full bg-[#00BCFF]/35"
      :style="{ width: `${offset + HANDLE}px` }"
      aria-hidden="true"
    />
    <p
      class="pointer-events-none absolute inset-0 grid place-items-center pl-10 text-[15px] font-semibold text-[#00BCFF]"
    >
      <span v-if="!busy">{{ t("blockstream.confirm.slide") }}</span>
      <span v-else class="flex items-center gap-2"
        ><BlockstreamSpinner class="size-4" />{{
          t("blockstream.confirm.sending")
        }}</span
      >
    </p>
    <div
      role="slider"
      tabindex="0"
      class="absolute top-0.5 left-0.5 grid size-[52px] cursor-grab touch-none place-items-center rounded-full bg-[#00BCFF] text-[#0A0A0A] shadow-[0_4px_12px_-2px_rgb(0_0_0/0.5)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:cursor-grabbing"
      :class="!dragging && 'transition-transform duration-200 ease-out'"
      :style="{ transform: `translateX(${offset}px)` }"
      :aria-label="t('blockstream.confirm.slide')"
      :aria-description="t('blockstream.confirm.slideKeys')"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="Math.round(progress * 100)"
      :aria-disabled="disabled || busy ? 'true' : undefined"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="end"
      @pointercancel="cancel"
      @keydown="onKey"
    >
      <BlockstreamIcon name="arrowLeft" class="size-6 rotate-180" />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Slide to Send: drag the handle to the end. From the keyboard, the arrow
 * keys move it and End or Enter sends.
 */
const props = withDefaults(
  defineProps<{ disabled?: boolean; busy?: boolean }>(),
  {
    busy: false,
    disabled: false,
  }
);
const emit = defineEmits<{ send: [] }>();
const { t } = useI18n();
const track = useTemplateRef("track");

const offset = ref(0);
const dragging = ref(false);
let startX = 0;

const HANDLE = 56;
function room(): number {
  return Math.max(1, (track.value?.clientWidth ?? HANDLE * 4) - HANDLE);
}
const progress = computed(() => Math.min(1, offset.value / room()));

function blocked(): boolean {
  return props.disabled || props.busy;
}

function finish() {
  offset.value = room();
  emit("send");
}

function start(event: PointerEvent) {
  if (blocked() || !(event.currentTarget instanceof HTMLElement)) {
    return;
  }
  dragging.value = true;
  startX = event.clientX - offset.value;
  event.currentTarget.setPointerCapture(event.pointerId);
}

function move(event: PointerEvent) {
  if (dragging.value) {
    offset.value = Math.min(room(), Math.max(0, event.clientX - startX));
  }
}

function end() {
  if (!dragging.value) {
    return;
  }
  dragging.value = false;
  if (progress.value > 0.9) {
    finish();
  } else {
    offset.value = 0;
  }
}

function cancel() {
  dragging.value = false;
  offset.value = 0;
}

function onKey(event: KeyboardEvent) {
  if (blocked()) {
    return;
  }
  if (event.key === "ArrowRight" || event.key === "ArrowUp") {
    event.preventDefault();
    offset.value = Math.min(room(), offset.value + room() / 4);
    if (progress.value >= 1) {
      finish();
    }
  } else if (
    event.key === "ArrowLeft" ||
    event.key === "ArrowDown" ||
    event.key === "Home"
  ) {
    event.preventDefault();
    offset.value = 0;
  } else if (event.key === "End" || event.key === "Enter") {
    event.preventDefault();
    finish();
  }
}

/** Back to the start when sending did not go through. */
watch(
  () => props.busy,
  (busy) => {
    if (!busy) {
      offset.value = 0;
    }
  }
);
</script>
