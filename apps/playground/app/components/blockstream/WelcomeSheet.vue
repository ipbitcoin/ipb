<template>
  <BlockstreamSheet
    v-model:open="app.welcome.value"
    :title="t('blockstream.created.title')"
  >
    <div class="flex flex-col items-center text-center">
      <span
        class="grid size-16 place-items-center rounded-full bg-[#00BCFF]/12"
        aria-hidden="true"
      >
        <BlockstreamIcon name="sealCheck" class="size-9 text-[#00BCFF]" />
      </span>
      <p class="mt-4 text-[14px] leading-relaxed text-white/75">
        {{ t("blockstream.created.body") }}
      </p>
    </div>
    <BlockstreamHint class="mt-4">{{
      t("blockstream.created.lesson")
    }}</BlockstreamHint>
    <div class="mt-5 flex flex-col gap-2">
      <BlockstreamButton block @click="backUp">
        {{ t("blockstream.backup.now") }}
      </BlockstreamButton>
      <BlockstreamButton
        block
        variant="link"
        @click="app.welcome.value = false"
      >
        {{ t("blockstream.created.later") }}
      </BlockstreamButton>
    </div>
  </BlockstreamSheet>
</template>

<script setup lang="ts">
/** "Welcome to Blockstream!" over a newly created wallet's Home. */
const { t } = useI18n();
const app = useBlockstream();

function backUp() {
  app.welcome.value = false;
  app.push({ name: "backup" });
}
</script>
