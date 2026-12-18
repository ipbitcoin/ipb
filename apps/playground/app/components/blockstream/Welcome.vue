<template>
  <div class="flex h-full flex-col overflow-y-auto px-6 pb-6">
    <div class="flex h-14 shrink-0 items-center justify-end">
      <button
        type="button"
        class="grid size-10 cursor-pointer place-items-center rounded-full text-white/85 transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        :aria-label="t('blockstream.appSettings.title')"
        @click="push({ name: 'appSettings' })"
      >
        <BlockstreamIcon name="sliders" class="size-6" />
      </button>
    </div>
    <div
      class="flex flex-1 flex-col items-center justify-center py-6 text-center"
    >
      <BlockstreamLogo class="h-11 w-auto" />
      <h1
        tabindex="-1"
        class="mt-12 max-w-[20rem] text-[32px] leading-[1.15] font-bold text-balance outline-none"
      >
        {{ t("blockstream.welcome.title") }}
      </h1>
      <p class="mt-3 max-w-[18rem] text-[16px] leading-snug text-white/60">
        {{ t("blockstream.welcome.subtitle") }}
      </p>
    </div>
    <div class="flex shrink-0 flex-col gap-3">
      <BlockstreamButton block @click="go('setup')">
        {{ t("blockstream.welcome.start") }}
      </BlockstreamButton>
      <BlockstreamButton block variant="outline" @click="go('jadeIntro')">
        {{ t("blockstream.welcome.jade") }}
      </BlockstreamButton>
      <i18n-t
        keypath="blockstream.welcome.legal"
        tag="p"
        class="mt-2 text-center text-[13px] leading-relaxed text-white/70"
        scope="global"
      >
        <template #terms>
          <span class="text-[#00BCFF]">{{
            t("blockstream.welcome.terms")
          }}</span>
        </template>
        <template #privacy>
          <span class="text-[#00BCFF]">{{
            t("blockstream.welcome.privacy")
          }}</span>
        </template>
      </i18n-t>
      <p class="text-center text-[12px] leading-relaxed text-white/45">
        {{ t("blockstream.welcome.playground") }}
      </p>
    </div>

    <BlockstreamSheet
      v-model:open="analytics"
      :title="t('blockstream.analytics.title')"
    >
      <p class="text-[14px] leading-relaxed text-white/75">
        {{ t("blockstream.analytics.body") }}
      </p>
      <button
        type="button"
        class="mt-3 cursor-pointer rounded text-[14px] font-semibold text-[#00BCFF] focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        :aria-expanded="details"
        @click="details = !details"
      >
        {{
          details
            ? t("blockstream.analytics.hide")
            : t("blockstream.analytics.show")
        }}
      </button>
      <div v-if="details" class="mt-3 grid gap-3 text-[13px] leading-relaxed">
        <div>
          <h3 class="font-semibold">
            {{ t("blockstream.analytics.collected") }}
          </h3>
          <p class="text-white/65">
            {{ t("blockstream.analytics.collectedList") }}
          </p>
        </div>
        <div>
          <h3 class="font-semibold">
            {{ t("blockstream.analytics.notCollected") }}
          </h3>
          <p class="text-white/65">
            {{ t("blockstream.analytics.notCollectedList") }}
          </p>
        </div>
      </div>
      <BlockstreamHint class="mt-4">{{
        t("blockstream.analytics.playground")
      }}</BlockstreamHint>
      <div class="mt-5 flex flex-col gap-2">
        <BlockstreamButton block @click="answer">
          {{ t("blockstream.analytics.allow") }}
        </BlockstreamButton>
        <BlockstreamButton block variant="link" @click="answer">
          {{ t("blockstream.analytics.deny") }}
        </BlockstreamButton>
      </div>
    </BlockstreamSheet>
  </div>
</template>

<script setup lang="ts">
/** The first screen: Get Started or Connect Jade. */
const { t } = useI18n();
const store = usePlaygroundStore();
const { push } = useBlockstream();

const analytics = ref(false);
const details = ref(false);
let next: "setup" | "jadeIntro" = "setup";

/** The first time, the analytics question comes before going on. */
function go(target: "setup" | "jadeIntro") {
  next = target;
  if (store.value.blockstream.introduced) {
    push({ name: target });
    return;
  }
  analytics.value = true;
}

function answer() {
  store.value.blockstream.introduced = true;
  analytics.value = false;
  push({ name: next });
}
</script>
