<template>
  <div
    ref="box"
    class="w-full"
    :style="{ height: `${FRAME_HEIGHT * scale}px` }"
  >
    <div
      class="relative origin-top-left rounded-[40px] outline-offset-4 focus-visible:outline-2 focus-visible:outline-brand"
      :style="{
        height: `${FRAME_HEIGHT}px`,
        transform: `scale(${scale})`,
        width: `${FRAME_WIDTH}px`,
      }"
      role="group"
      tabindex="0"
      data-jade-device
      :aria-label="t('jade.device')"
      :aria-describedby="hintId"
      @keydown="onKey"
    >
      <span :id="hintId" class="sr-only">{{ t("jade.keys") }}</span>

      <!-- Top edge: the two navigation buttons, A (previous) and B (next).
           Each takes taps well beyond its thin pill, for fingers. -->
      <button
        v-for="side in SIDES"
        :key="side.id"
        type="button"
        tabindex="-1"
        class="absolute top-[1px] h-[12px] w-[58px] cursor-pointer touch-none rounded-t-[6px] transition-transform duration-75 before:absolute before:-inset-x-[14px] before:-top-[30px] before:-bottom-[20px] before:content-['']"
        :style="{
          background: pillShade,
          left: `${side.x - 29}px`,
          transform: held[side.id] ? 'translateY(3px)' : 'none',
        }"
        :aria-label="t(`jade.buttons.${side.id}`)"
        @pointerdown="down(side.id, $event)"
        @pointerup="up(side.id)"
        @pointercancel="cancel(side.id)"
        @lostpointercapture="cancel(side.id)"
        @click="assistedPress($event, side.id)"
        @contextmenu.prevent
      />

      <!-- Bottom edge: power. -->
      <button
        type="button"
        class="absolute bottom-[1px] left-[44px] h-[12px] w-[40px] cursor-pointer touch-none rounded-b-[6px] transition-transform duration-75 before:absolute before:-inset-x-[16px] before:-top-[22px] before:-bottom-[26px] before:content-[''] focus-visible:outline-2 focus-visible:outline-brand"
        :style="{
          background: pillShade,
          transform: powerHeld ? 'translateY(-3px)' : 'none',
        }"
        :aria-label="t('jade.buttons.power')"
        :aria-pressed="jade.powered.value"
        @pointerdown="powerDown"
        @pointerup="powerUp"
        @pointercancel="powerCancel"
        @click="powerKey"
        @keydown.stop
        @contextmenu.prevent
      />

      <!-- The aluminium case. -->
      <div
        class="absolute inset-x-0 rounded-[40px]"
        :style="{
          background: caseShade,
          boxShadow: caseShadow,
          height: `${BODY_HEIGHT}px`,
          top: `${EDGE}px`,
        }"
      >
        <!-- USB-C, on the right end. -->
        <span
          class="absolute top-1/2 right-[1px] h-[30px] w-[5px] -translate-y-1/2 rounded-full bg-neutral-950/85 shadow-[inset_1px_0_1px_oklch(1_0_0/0.15)]"
          aria-hidden="true"
        />

        <!-- Front glass around the screen. -->
        <div
          class="absolute top-[14px] left-[14px] h-[197px] w-[352px] rounded-[26px] bg-[#050505] shadow-[inset_0_0_0_1px_oklch(1_0_0/0.06),inset_0_1px_0_oklch(1_0_0/0.12)]"
        >
          <div
            class="absolute top-[13px] left-[16px] h-[170px] w-[320px] overflow-hidden"
          >
            <JadeScreen />
          </div>
        </div>

        <!-- The front button: select. -->
        <button
          type="button"
          tabindex="-1"
          class="absolute top-[56px] left-[393px] h-[112px] w-[68px] cursor-pointer touch-none rounded-[18px] transition-[transform,box-shadow] duration-75"
          :style="{
            background: keyShade,
            boxShadow: selectHeld ? keyShadowPressed : keyShadow,
            transform: selectHeld ? 'translateY(1px)' : 'none',
          }"
          :aria-label="t('jade.buttons.select')"
          @pointerdown="selectDown"
          @pointerup="selectUp"
          @pointercancel="selectHeld = false"
          @pointerleave="selectHeld = false"
          @click="assistedPress($event, 'select')"
          @contextmenu.prevent
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { CASE_SWATCHES } from "~/utils/jade";

/**
 * The Jade Plus itself, about 65 × 30 mm drawn at 7.5 px a millimetre so
 * the 1.9" screen is its real 320 × 170 pixels. Two buttons on the top
 * edge move left and right (both at once select), the big front button
 * selects, and power sits on the bottom edge. Scaled down to fit.
 */
const { t } = useI18n();
const jade = useJade();
const screens = useJadeScreens();
const playground = usePlaygroundStore();

const FRAME_WIDTH = 488;
const EDGE = 8;
const BODY_HEIGHT = 225;
const FRAME_HEIGHT = BODY_HEIGHT + 2 * EDGE;

const SIDES = [
  { id: "prev", x: 98 },
  { id: "next", x: 383 },
] as const;

const hintId = useId();

const box = useTemplateRef<HTMLDivElement>("box");
const scale = ref(1);
const observer = new ResizeObserver((entries) => {
  const width = entries[0]?.contentRect.width ?? FRAME_WIDTH;
  scale.value = Math.min(1, width / FRAME_WIDTH);
});
onMounted(() => {
  if (box.value) {
    observer.observe(box.value);
  }
});

const colour = computed(() => CASE_SWATCHES[playground.value.jade.colour]);

const caseShade = computed(
  () =>
    `linear-gradient(180deg, color-mix(in oklch, ${colour.value} 70%, white) 0%, ${colour.value} 14%, ${colour.value} 82%, color-mix(in oklch, ${colour.value} 70%, black) 100%)`
);
const caseShadow =
  "inset 0 1px 1px oklch(1 0 0 / 0.35), inset 0 -2px 3px oklch(0 0 0 / 0.25), 0 1px 2px oklch(0 0 0 / 0.2), 0 12px 28px -8px oklch(0 0 0 / 0.35)";
const pillShade = computed(
  () =>
    `linear-gradient(180deg, color-mix(in oklch, ${colour.value} 85%, white), color-mix(in oklch, ${colour.value} 80%, black))`
);
const keyShade = computed(
  () =>
    `linear-gradient(160deg, color-mix(in oklch, ${colour.value} 80%, white) 0%, ${colour.value} 45%, color-mix(in oklch, ${colour.value} 85%, black) 100%)`
);
const keyShadow =
  "inset 0 1px 1px oklch(1 0 0 / 0.4), inset 0 -2px 2px oklch(0 0 0 / 0.2), 0 1px 2px oklch(0 0 0 / 0.35)";
const keyShadowPressed =
  "inset 0 2px 4px oklch(0 0 0 / 0.3), 0 0 1px oklch(0 0 0 / 0.35)";

// The top buttons act on release, so a press of both is one select.
// Held alone for half a second, a button repeats every 100 ms.
type Side = "prev" | "next";
const held = reactive<Record<Side, boolean>>({ next: false, prev: false });
let chord = false;
let repeated = false;
let delay: ReturnType<typeof setTimeout> | undefined;
let repeat: ReturnType<typeof setInterval> | undefined;

function stopRepeat() {
  clearTimeout(delay);
  clearInterval(repeat);
  delay = undefined;
  repeat = undefined;
}

function down(side: Side, event: PointerEvent) {
  if (event.currentTarget instanceof Element) {
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  held[side] = true;
  if (held.prev && held.next) {
    chord = true;
    stopRepeat();
    return;
  }
  repeated = false;
  stopRepeat();
  delay = setTimeout(() => {
    repeated = true;
    screens.press(side);
    repeat = setInterval(() => screens.press(side), 100);
  }, 500);
}

function up(side: Side) {
  if (!held[side]) {
    return;
  }
  held[side] = false;
  stopRepeat();
  if (chord) {
    if (!held.prev && !held.next) {
      chord = false;
      screens.press("select");
    }
    return;
  }
  if (!repeated) {
    screens.press(side);
  }
  repeated = false;
}

function cancel(side: Side) {
  if (!held[side]) {
    return;
  }
  held[side] = false;
  stopRepeat();
  if (!held.prev && !held.next) {
    chord = false;
  }
}

const selectHeld = ref(false);

function selectDown() {
  selectHeld.value = true;
}

function selectUp() {
  if (selectHeld.value) {
    selectHeld.value = false;
    screens.press("select");
  }
}

// Power: a press turns Jade on; holding it for 0.8 s turns it off.
const powerHeld = ref(false);
let powerTimer: ReturnType<typeof setTimeout> | undefined;

function powerDown(event: PointerEvent) {
  if (event.currentTarget instanceof Element) {
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  powerHeld.value = true;
  if (jade.powered.value) {
    powerTimer = setTimeout(() => {
      powerTimer = undefined;
      screens.powerOff();
    }, 800);
  }
}

function powerUp() {
  if (!powerHeld.value) {
    return;
  }
  powerHeld.value = false;
  clearTimeout(powerTimer);
  powerTimer = undefined;
  if (!jade.powered.value) {
    screens.powerOn();
  }
}

function powerCancel() {
  powerHeld.value = false;
  clearTimeout(powerTimer);
  powerTimer = undefined;
}

/**
 * A click with no pointer behind it (a screen reader activating the
 * button) presses it once; pointer presses go through down and up.
 */
function assistedPress(event: MouseEvent, button: Side | "select") {
  if (event.detail === 0) {
    screens.press(button);
  }
}

/** From the keyboard (a click with no pointer), power toggles at once. */
function powerKey(event: MouseEvent) {
  if (event.detail !== 0) {
    return;
  }
  if (jade.powered.value) {
    screens.powerOff();
  } else {
    screens.powerOn();
  }
}

function onKey(event: KeyboardEvent) {
  if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    event.preventDefault();
    screens.press("prev");
  } else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    event.preventDefault();
    screens.press("next");
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (!event.repeat) {
      screens.press("select");
    }
  }
}

onBeforeUnmount(() => {
  observer.disconnect();
  stopRepeat();
  clearTimeout(powerTimer);
});
</script>
