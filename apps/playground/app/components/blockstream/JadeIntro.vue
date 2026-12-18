<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.jade.introTitle')" quiet />
    <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pb-6">
      <div
        class="flex flex-1 flex-col items-center justify-center gap-5 py-6 text-center"
      >
        <BlockstreamJadeArt class="h-44 w-auto" />
        <p
          class="text-[26px] leading-tight font-bold text-balance"
          aria-hidden="true"
        >
          {{ t("blockstream.jade.introTitle") }}
        </p>
        <p class="max-w-[20rem] text-[15px] leading-relaxed text-white/65">
          {{ t("blockstream.jade.introBody") }}
        </p>
      </div>
      <BlockstreamHint class="mb-4">{{
        t("blockstream.jade.introLesson")
      }}</BlockstreamHint>
      <div class="flex flex-col gap-3">
        <BlockstreamButton block @click="connect">{{
          t("blockstream.welcome.jade")
        }}</BlockstreamButton>
        <BlockstreamButton block variant="link" unavailable>{{
          t("blockstream.jade.buy")
        }}</BlockstreamButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/** "Welcome to Blockstream Jade", before looking for one. */
const { t } = useI18n();
const app = useBlockstream();
const jade = useBlockstreamJade();

function connect() {
  jade.stopConnecting();
  app.push({ name: "jadeSearch" });
}
</script>
