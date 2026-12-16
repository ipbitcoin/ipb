<template>
  <header
    class="relative z-10 flex h-14 shrink-0 items-center gap-6 border-b border-black/6 bg-white px-4"
  >
    <NuxtLink
      :to="localePath('/')"
      class="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
    >
      <PlayLogo />
      <span class="sr-only">{{ t("shell.home") }}</span>
    </NuxtLink>
    <span
      class="hidden rounded-full bg-brand-soft px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.12em] text-[#8a5300] uppercase lg:inline"
    >
      {{ t("shell.playMoney") }}
    </span>
    <PlayNetworkStatus class="ml-auto" />
    <PlayLanguage />
  </header>
</template>

<script setup lang="ts">
const { t } = useI18n();
const localePath = useLocalePath();
</script>
