<template>
  <div class="flex flex-col gap-3">
    <!-- The viewfinder: another app's QR code on this page, or the
         device's own camera. -->
    <div
      class="relative grid aspect-square w-full max-w-[300px] place-items-center self-center overflow-hidden rounded-[24px] bg-black"
    >
      <PlayCameraFeed
        v-if="source === QR_CAMERA"
        :unsupported="t('bevolut.scan.unsupported')"
        :denied="t('bevolut.scan.denied')"
        @read="emit('read', $event)"
      />
      <div
        v-else-if="target"
        class="size-[62%] rounded-xl bg-white p-2.5 [&>svg]:size-full"
        role="img"
        :aria-label="`${appName(target.app)} · ${target.label}`"
        v-html="frameSvg"
      />
      <p v-else class="px-8 text-center text-[14px] text-pretty text-white/75">
        {{ t("bevolut.scan.nothing") }}
      </p>
      <span
        aria-hidden="true"
        class="pointer-events-none absolute inset-5 rounded-[20px] border-2 border-white/40"
      />
    </div>
    <BevolutCard class="bg-white/6">
      <fieldset>
        <legend class="sr-only">{{ t("bevolut.scan.pointAt") }}</legend>
        <label
          v-for="option in options"
          :key="option.id"
          class="flex cursor-pointer items-center gap-3 px-4 py-3 text-[15px] font-medium transition-colors duration-100 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-bv-link hover:bg-white/4"
        >
          <input
            v-model="source"
            type="radio"
            class="sr-only"
            :name="groupName"
            :value="option.id"
          />
          <span class="min-w-0 flex-1 truncate">{{
            option.label || t("bevolut.scan.camera")
          }}</span>
          <BevolutIcon
            v-if="source === option.id"
            name="check"
            class="size-5 shrink-0 text-bv-link"
          />
        </label>
      </fieldset>
    </BevolutCard>
  </div>
</template>

<script setup lang="ts">
/** Reads an address from another app's screen on this page, or a camera. */
const emit = defineEmits<{ read: [parts: string[]] }>();
const { t } = useI18n();
const groupName = useId();
const { appName, frameSvg, options, source, target } = useQrViewfinder(
  "bevolut",
  (parts) => emit("read", parts)
);
</script>
