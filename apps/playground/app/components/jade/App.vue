<template>
  <div class="flex min-h-full flex-col gap-5 p-5">
    <!-- The device itself: its screen speaks English, as Jade does. -->
    <div class="flex flex-col gap-2">
      <JadeDevice />
      <p class="text-[12px] leading-relaxed text-neutral-600">
        <span class="pointer-coarse:hidden">{{ t("jade.keys") }}</span>
        <span class="hidden pointer-coarse:inline">{{ t("jade.touch") }}</span>
      </p>
    </div>

    <!-- What the playground wants you to notice right now. -->
    <div
      v-if="screens.hint.value === 'restore'"
      class="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12px] leading-relaxed text-amber-950 shadow-[inset_0_0_0_1px_oklch(0.8_0.1_80/0.5)]"
      role="alert"
    >
      {{ t("jade.hints.restore") }}
    </div>
    <div
      v-else-if="screens.hint.value === 'seedqr'"
      class="rounded-xl bg-black/3 px-3.5 py-2.5 text-[12px] leading-relaxed text-neutral-700"
      role="status"
    >
      {{ t("jade.hints.seedqr") }}
    </div>
    <div
      v-if="jade.wiped.value"
      ref="lesson"
      class="flex flex-col gap-1.5 rounded-xl bg-red-50 px-3.5 py-3 text-red-950 shadow-[inset_0_0_0_1px_oklch(0.75_0.12_25/0.45)]"
      role="alert"
    >
      <h3 class="text-[13px] font-semibold">
        {{ t("jade.hints.wipedTitle") }}
      </h3>
      <p class="text-[12px] leading-relaxed">{{ t("jade.hints.wiped") }}</p>
      <button
        type="button"
        class="self-start cursor-pointer rounded-full bg-red-950/8 px-3 py-1 text-[12px] font-medium transition-[background-color,scale] duration-150 ease-out hover:bg-red-950/14 focus-visible:outline-2 focus-visible:outline-brand motion-safe:active:scale-[0.97]"
        @click="jade.wiped.value = false"
      >
        {{ t("jade.hints.dismiss") }}
      </button>
    </div>
    <div
      v-if="screens.paper.value"
      class="flex items-center gap-3.5 rounded-xl bg-[#f7f4ec] p-3 shadow-[0_1px_2px_oklch(0_0_0/0.12),0_6px_16px_-6px_oklch(0_0_0/0.2)]"
    >
      <div class="shrink-0 bg-white p-1.5">
        <JadeQr
          :modules="screens.paper.value.modules"
          :max="96"
          :label="t('jade.hints.paperTitle')"
        />
      </div>
      <div class="flex min-w-0 flex-col gap-1.5">
        <h3 class="text-[13px] font-medium text-neutral-950">
          {{ t("jade.hints.paperTitle") }}
        </h3>
        <p class="text-[12px] leading-relaxed text-neutral-600">
          {{ t("jade.hints.paper") }}
        </p>
        <button
          type="button"
          class="self-start cursor-pointer rounded-full bg-black/5 px-3 py-1 text-[12px] font-medium text-neutral-800 transition-[background-color,scale] duration-150 ease-out hover:bg-black/10 focus-visible:outline-2 focus-visible:outline-brand motion-safe:active:scale-[0.97]"
          @click="screens.paper.value = null"
        >
          {{ t("jade.hints.throwAway") }}
        </button>
      </div>
    </div>

    <!-- The playground's controls around it: cables, camera, case. -->
    <section class="flex flex-col gap-3" :aria-label="t('jade.desk')">
      <div class="flex flex-col gap-2">
        <h3 class="text-[13px] font-medium text-neutral-950">
          {{ t("jade.cable") }}
        </h3>
        <div
          class="flex flex-wrap gap-1.5"
          role="radiogroup"
          :aria-label="t('jade.cable')"
          @keydown="radioArrows"
        >
          <button
            v-for="option in cableOptions"
            :key="option.id"
            type="button"
            role="radio"
            class="inline-flex cursor-pointer items-center gap-1.5 rounded-full py-1 pr-3 pl-1.5 text-[12px] font-medium transition-[background-color,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-brand motion-safe:active:scale-[0.97]"
            :class="
              cable === option.id
                ? 'bg-neutral-950 text-white'
                : 'bg-black/4 text-neutral-700 hover:bg-black/8 hover:text-neutral-950'
            "
            :aria-checked="cable === option.id"
            :tabindex="cable === option.id ? 0 : -1"
            @click="plug(option.id)"
          >
            <PlayAppIcon
              v-if="option.id !== 'none'"
              :app="option.id"
              class="size-5"
            />
            <span
              v-else
              class="grid size-5 place-items-center text-[13px]"
              aria-hidden="true"
              >–</span
            >
            {{ option.label }}
          </button>
        </div>
        <p class="text-[12px] leading-relaxed text-neutral-600" role="status">
          {{ linkText }}
        </p>
      </div>

      <JadeCameraAim v-if="screens.cameraOn.value" />

      <details class="group rounded-xl bg-black/3 px-3.5 py-2.5">
        <summary
          class="cursor-pointer text-[13px] font-medium text-neutral-800 marker:text-neutral-400 focus-visible:outline-2 focus-visible:outline-brand"
        >
          {{ t("jade.more") }}
        </summary>
        <div class="flex flex-col gap-3 pt-3">
          <div class="flex flex-col gap-2">
            <span class="text-[12px] font-medium text-neutral-700">{{
              t("jade.colour")
            }}</span>
            <div
              class="flex gap-2"
              role="radiogroup"
              :aria-label="t('jade.colour')"
              @keydown="radioArrows"
            >
              <button
                v-for="colour in JADE_COLOURS"
                :key="colour"
                type="button"
                role="radio"
                class="size-7 cursor-pointer rounded-full shadow-[inset_0_0_0_1px_oklch(0_0_0/0.15)] transition-[scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-safe:active:scale-[0.92]"
                :class="
                  store.jade.colour === colour &&
                  'outline-2 outline-offset-2 outline-neutral-950'
                "
                :style="{ background: CASE_SWATCHES[colour] }"
                :aria-checked="store.jade.colour === colour"
                :tabindex="store.jade.colour === colour ? 0 : -1"
                :aria-label="t(`jade.colours.${colour}`)"
                :title="t(`jade.colours.${colour}`)"
                @click="store.jade.colour = colour"
              />
            </div>
          </div>
          <p class="text-[12px] leading-relaxed text-neutral-500">
            {{ t("jade.licence") }}
            {{ t("jade.licenceTexts") }}
            <template v-for="(licence, index) in LICENCES" :key="licence.href"
              ><template v-if="index > 0">, </template
              ><a
                :href="licence.href"
                target="_blank"
                rel="noopener"
                class="underline underline-offset-2 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-brand"
                >{{ licence.name }}</a
              ></template
            >.
          </p>
        </div>
      </details>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { JadeHost } from "~/composables/useJade";
import { JADE_COLOURS } from "~/composables/usePlaygroundStore";
import { CASE_SWATCHES } from "~/utils/jade";
import { radioArrows } from "~/utils/radio";

const { t } = useI18n();
const playground = usePlaygroundStore();
const store = computed(() => playground.value);
const jade = useJade();
const screens = useJadeScreens();
const { desktop } = useShell();

// The wipe lesson may open below the fold, in a short column: bring it up.
const lesson = useTemplateRef<HTMLDivElement>("lesson");
watch(lesson, (element) => {
  element?.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

/** The firmware's licence and those of the fonts its atlases draw. */
const LICENCES = [
  { href: "/jade/LICENSE.txt", name: "Jade" },
  { href: "/jade/LICENSE-DejaVu.txt", name: "DejaVu Sans" },
  { href: "/jade/LICENSE-Ubuntu.txt", name: "Ubuntu" },
];

type Cable = JadeHost | "none";

/** Where the USB cable can go: Sparrow, or the Blockstream App on a computer. */
const cableOptions = computed<{ id: Cable; label: string }[]>(() => [
  { id: "none", label: t("jade.unplugged") },
  { id: "sparrow", label: t("apps.sparrow.name") },
  ...(desktop.value && playground.value.blockstream.layout === "desktop"
    ? [{ id: "blockstream" as const, label: t("apps.blockstream.name") }]
    : []),
]);

const cable = computed<Cable>(() =>
  jade.link.value?.transport === "usb" ? jade.link.value.host : "none"
);

function plug(id: Cable) {
  if (id === "none") {
    if (jade.link.value?.transport === "usb") {
      jade.disconnect();
    }
    return;
  }
  jade.connect(id, "usb");
}

const linkText = computed(() => {
  const link = jade.link.value;
  if (!jade.powered.value) {
    return t("jade.off");
  }
  if (!link) {
    return t("jade.noLink");
  }
  const app = t(`apps.${link.host}.name`);
  return link.transport === "usb"
    ? t("jade.usbLinked", { app })
    : t("jade.bluetoothLinked", { app });
});
</script>
