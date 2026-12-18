<template>
  <div class="flex flex-col gap-2 rounded-xl bg-black/3 px-3.5 py-3">
    <h3 class="text-[13px] font-medium text-neutral-950">
      {{ t("jade.camera.title") }}
    </h3>
    <div
      class="flex flex-wrap gap-1.5"
      role="radiogroup"
      :aria-label="t('jade.camera.title')"
      @keydown="radioArrows"
    >
      <button
        v-for="(qr, index) in aim.visible.value"
        :key="qr.id"
        type="button"
        role="radio"
        class="inline-flex cursor-pointer items-center gap-1.5 rounded-full py-1 pr-3 pl-1.5 text-[12px] font-medium transition-[background-color,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-brand motion-safe:active:scale-[0.97]"
        :class="
          !real && aim.aimed.value?.id === qr.id
            ? 'bg-neutral-950 text-white'
            : 'bg-black/4 text-neutral-700 hover:bg-black/8 hover:text-neutral-950'
        "
        :aria-checked="!real && aim.aimed.value?.id === qr.id"
        :tabindex="
          checked === qr.id || (checked === null && index === 0) ? 0 : -1
        "
        @click="pick(qr.id)"
      >
        <PlayAppIcon :app="qr.app" class="size-5" />
        {{ qr.paper ? t("jade.camera.paper") : t(`apps.${qr.app}.name`) }} ·
        {{ qr.label }}
      </button>
      <button
        type="button"
        role="radio"
        class="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-[background-color,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-brand motion-safe:active:scale-[0.97]"
        :class="
          real
            ? 'bg-neutral-950 text-white'
            : 'bg-black/4 text-neutral-700 hover:bg-black/8 hover:text-neutral-950'
        "
        :aria-checked="real"
        :tabindex="
          real || (checked === null && aim.visible.value.length === 0) ? 0 : -1
        "
        @click="useReal"
      >
        {{ t("jade.camera.real") }}
      </button>
    </div>
    <p
      v-if="!real && aim.visible.value.length === 0"
      class="text-[12px] leading-relaxed text-neutral-600"
      role="status"
    >
      {{ t("jade.camera.nothing") }}
    </p>
    <div
      v-if="real"
      class="aspect-4/3 w-full max-w-[320px] overflow-hidden rounded-lg"
    >
      <PlayCameraFeed
        :unsupported="t('jade.camera.unsupported')"
        :denied="t('jade.camera.denied')"
        @read="screens.feedCamera($event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { radioArrows } from "~/utils/radio";

/**
 * Where Jade's camera points: at a QR code another app shows on this
 * page (or one on paper on the desk), or through this device's own
 * camera at a real one.
 */
const { t } = useI18n();
const screens = useJadeScreens();
const aim = screens.aim;
const real = screens.realCamera;

/** The chosen source, if any: a QR code's id, or "real". */
const checked = computed(() => {
  if (real.value) {
    return "real";
  }
  const id = aim.aimed.value?.id;
  return id && aim.visible.value.some((qr) => qr.id === id) ? id : null;
});

function pick(id: string) {
  real.value = false;
  aim.aimAt(id);
}

function useReal() {
  real.value = true;
}
</script>
