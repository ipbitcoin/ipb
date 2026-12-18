<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.import.title')" />
    <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6">
      <ol
        class="list-decimal space-y-1.5 pl-5 text-[14px] leading-relaxed text-white/75"
      >
        <li>{{ t("blockstream.import.step1") }}</li>
        <li>{{ t("blockstream.import.step2") }}</li>
        <li>{{ t("blockstream.import.step3") }}</li>
      </ol>
      <BlockstreamScanner @read="onRead" />
      <p
        v-if="error"
        class="text-[14px] font-semibold text-[#FF6467]"
        role="alert"
      >
        {{ error }}
      </p>
      <BlockstreamHint>{{ t("blockstream.import.lesson") }}</BlockstreamHint>
    </div>
  </div>
</template>

<script setup lang="ts">
/** Import PubKey: read Jade's exported key to add a QR watch-only wallet. */
const { t } = useI18n();
const jade = useBlockstreamJade();
const error = ref("");

function onRead(parts: string[]) {
  const outcome = jade.importKey(parts);
  if (outcome === "wrong") {
    error.value = t("blockstream.import.wrong");
  } else if (outcome === "path") {
    error.value = t("blockstream.import.path");
  } else {
    error.value = "";
  }
}
</script>
