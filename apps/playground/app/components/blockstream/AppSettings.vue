<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.appSettings.title')" />
    <div class="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 pb-6">
      <section :aria-labelledby="`${id}-general`">
        <h2
          :id="`${id}-general`"
          class="mb-2 text-[13px] font-semibold tracking-wide text-white/55 uppercase"
        >
          {{ t("blockstream.appSettings.general") }}
        </h2>
        <div class="flex flex-col gap-2">
          <BlockstreamRow
            icon="globe"
            :title="t('blockstream.appSettings.language')"
            :subtitle="t('blockstream.appSettings.languageBody')"
            :value="languageName"
            :chevron="false"
            @click="app.toast('blockstream.appSettings.languageBody')"
          />
          <BlockstreamRow
            icon="sliders"
            :title="t('blockstream.analytics.title')"
            :chevron="false"
            @click="app.toast('blockstream.appSettings.analyticsBody')"
          />
        </div>
      </section>

      <section :aria-labelledby="`${id}-network`">
        <h2
          :id="`${id}-network`"
          class="mb-2 text-[13px] font-semibold tracking-wide text-white/55 uppercase"
        >
          {{ t("blockstream.appSettings.network") }}
        </h2>
        <div class="flex flex-col gap-2">
          <BlockstreamRow
            v-for="row in NETWORK_ROWS"
            :key="row.key"
            :icon="row.icon"
            :title="t(`blockstream.appSettings.${row.key}`)"
            :subtitle="t(`blockstream.appSettings.${row.key}Body`)"
            :value="t('blockstream.common.off')"
            unavailable
          />
        </div>
      </section>

      <BlockstreamHint>{{
        t("blockstream.appSettings.lesson")
      }}</BlockstreamHint>
    </div>
  </div>
</template>

<script setup lang="ts">
/** App Settings: network options, all left out of the playground. */
const { t, locale } = useI18n();
const app = useBlockstream();
const id = useId();

const NETWORK_ROWS = [
  { icon: "shield", key: "tor" },
  { icon: "globe", key: "proxy" },
  { icon: "cpu", key: "electrum" },
  { icon: "drop", key: "testnet" },
] as const;

const languageName = computed(
  () =>
    new Intl.DisplayNames([locale.value], { type: "language" }).of(
      locale.value
    ) ?? locale.value
);
</script>
