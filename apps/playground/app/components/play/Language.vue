<template>
  <div
    role="group"
    :aria-label="t('shell.language')"
    class="inline-flex items-center rounded-full bg-black/5 p-0.5 font-mono text-[11px] leading-none font-medium tracking-[0.08em]"
  >
    <NuxtLink
      v-for="option in OPTIONS"
      :key="option.code"
      :to="switchLocalePath(option.code)"
      :hreflang="option.code"
      :lang="option.code"
      :aria-label="option.label"
      :aria-current="locale === option.code ? 'true' : undefined"
      class="rounded-full px-2.5 py-1.5 transition-[background-color,color,box-shadow] duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      :class="
        locale === option.code
          ? 'bg-white text-neutral-950 shadow-button-light'
          : 'text-neutral-500 hover:text-neutral-950'
      "
    >
      {{ option.short }}
    </NuxtLink>
  </div>
</template>

<script setup lang="ts">
const OPTIONS = [
  { code: "pt", label: "Português", short: "PT" },
  { code: "en", label: "English", short: "EN" },
] as const;

const { t, locale } = useI18n();
const switchLocalePath = useSwitchLocalePath();
</script>
