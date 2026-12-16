<template>
  <div class="font-brand">
    <NuxtRouteAnnouncer />
    <NuxtPage />
  </div>
</template>

<script setup lang="ts">
// Every page, the apps included, declares its language for screen readers.
const i18nHead = useLocaleHead();
useHead(() => ({ htmlAttrs: { lang: i18nHead.value.htmlAttrs?.lang } }));
</script>
