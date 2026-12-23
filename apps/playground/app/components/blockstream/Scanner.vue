<template>
  <div class="flex flex-col gap-3">
    <!-- The viewfinder: another app's QR code on this page, or the
         device's own camera. -->
    <div
      class="relative grid aspect-square w-full max-w-[340px] self-center place-items-center overflow-hidden rounded-xl bg-black"
    >
      <PlayCameraFeed
        v-if="source === QR_CAMERA"
        :unsupported="t('blockstream.scan.unsupported')"
        :denied="t('blockstream.scan.denied')"
        @progress="cameraProgress = $event"
        @read="emit('read', $event)"
      />
      <template v-else-if="target">
        <div
          class="size-[64%] rounded-md bg-white p-2 [&>svg]:size-full"
          role="img"
          :aria-label="`${appName(target.app)} · ${target.label}`"
          v-html="frameSvg"
        />
        <span
          class="absolute top-2.5 left-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[12px] text-white"
        >
          {{ appName(target.app) }} · {{ target.label }}
        </span>
      </template>
      <p
        v-else
        class="max-w-[16rem] px-4 text-center text-[13px] text-white/75"
      >
        {{ t("blockstream.scan.nothing") }}
      </p>
      <span
        v-for="corner in CORNERS"
        :key="corner"
        aria-hidden="true"
        class="pointer-events-none absolute size-10 border-[#00BCFF]"
        :class="corner"
      />
    </div>

    <div
      class="mx-auto h-1.5 w-full max-w-[340px] overflow-hidden rounded-full bg-white/10"
      role="progressbar"
      :aria-label="t('blockstream.scan.progress')"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="Math.round(progress * 100)"
    >
      <div
        class="h-full rounded-full bg-[#00BCFF] transition-[width] duration-150"
        :style="{ width: `${progress * 100}%` }"
      />
    </div>

    <fieldset class="flex flex-col gap-1.5">
      <legend class="mb-1.5 text-[13px] text-white/60">
        {{ t("blockstream.scan.pointAt") }}
      </legend>
      <label
        v-for="option in options"
        :key="option.id"
        class="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-[14px] transition-colors duration-100 focus-within:outline-2 focus-within:outline-[#4FD1FF]"
        :class="
          source === option.id
            ? 'border-[#00BCFF] bg-[#062F4A]'
            : 'border-[#262626] bg-[#181818] hover:bg-[#2F2F2F]'
        "
      >
        <input
          v-model="source"
          type="radio"
          class="sr-only"
          :name="groupName"
          :value="option.id"
        />
        <BlockstreamIcon
          :name="option.id === QR_CAMERA ? 'camera' : 'qr'"
          class="size-5 shrink-0 text-white/80"
        />
        <span class="min-w-0 flex-1 truncate">{{
          option.label || t("blockstream.scan.camera")
        }}</span>
        <BlockstreamIcon
          v-if="source === option.id"
          name="check"
          class="size-5 shrink-0 text-[#00BCFF]"
        />
      </label>
    </fieldset>

    <BlockstreamButton
      v-if="source !== QR_CAMERA && target"
      variant="dark"
      size="medium"
      icon="refresh"
      :disabled="reading"
      @click="read"
    >
      {{ t("blockstream.scan.again") }}
    </BlockstreamButton>
  </div>
</template>

<script setup lang="ts">
/**
 * The app's QR scanner. It reads the codes other apps show on this page
 * (Jade's screen, another wallet's address), newest first, or the
 * device's real camera.
 */
const emit = defineEmits<{ read: [parts: string[]] }>();
const { t } = useI18n();
const groupName = useId();
const {
  appName,
  cameraProgress,
  frameSvg,
  options,
  progress,
  read,
  reading,
  source,
  target,
} = useQrViewfinder("blockstream", (parts) => emit("read", parts));

const CORNERS = [
  "top-3 left-3 rounded-tl-lg border-t-[3px] border-l-[3px]",
  "top-3 right-3 rounded-tr-lg border-t-[3px] border-r-[3px]",
  "bottom-3 left-3 rounded-bl-lg border-b-[3px] border-l-[3px]",
  "right-3 bottom-3 rounded-br-lg border-r-[3px] border-b-[3px]",
];
</script>
