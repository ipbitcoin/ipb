<template>
  <div
    class="absolute inset-0 z-50 flex flex-col bg-black text-white"
    role="dialog"
    aria-modal="true"
    :aria-label="t('bw.scan.title')"
    @keydown.esc="emit('close')"
  >
    <div class="flex items-center justify-between px-3 py-2">
      <h2 class="text-[17px] font-semibold">{{ t("bw.scan.title") }}</h2>
      <button
        ref="closeButton"
        type="button"
        class="grid size-10 cursor-pointer place-items-center rounded-full bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
        :aria-label="t('bw.common.close')"
        @click="emit('close')"
      >
        <BwIcon name="close" class="size-5" />
      </button>
    </div>
    <div
      class="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden"
    >
      <video
        ref="video"
        class="absolute inset-0 size-full object-cover"
        playsinline
        muted
      />
      <div
        v-if="!problem"
        aria-hidden="true"
        class="relative size-56 rounded-3xl shadow-[0_0_0_9999px_rgb(0_0_0/0.45)] outline-2 outline-white/80"
      />
      <p
        v-if="problem"
        class="relative max-w-[16rem] text-center text-[15px] leading-relaxed text-white/85"
      >
        {{ problem }}
      </p>
    </div>
    <p class="px-6 py-5 text-center text-[13px] text-white/70">
      {{ t("bw.scan.hint") }}
    </p>
  </div>
</template>

<script setup lang="ts">
const emit = defineEmits<{ close: []; result: [text: string] }>();
const { t } = useI18n();
const video = useTemplateRef<HTMLVideoElement>("video");
const closeButton = useTemplateRef("closeButton");
const scanner = useQrScanner(video, (text) => {
  emit("result", text);
  return true;
});
const problem = computed(() => {
  if (scanner.problem.value === "unsupported") {
    return t("bw.scan.unsupported");
  }
  return scanner.problem.value === "denied" ? t("bw.scan.denied") : "";
});

onMounted(() => closeButton.value?.focus());
</script>
