<template>
  <div class="font-brand">
    <NuxtRouteAnnouncer />
    <NuxtPage />
  </div>
</template>

<script setup lang="ts">
// Every page declares its language, and links its other-language version.
const i18nHead = useLocaleHead();
useHead(() => ({
  htmlAttrs: { lang: i18nHead.value.htmlAttrs?.lang },
  link: [...(i18nHead.value.link ?? [])],
}));
</script>
