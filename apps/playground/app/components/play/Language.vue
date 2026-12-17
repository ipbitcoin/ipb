<template>
  <div
    role="group"
    :aria-label="t('shell.language')"
    class="relative grid grid-cols-2 rounded-full bg-black/5 p-0.5 font-mono text-[12px] leading-none font-medium tracking-[0.08em]"
  >
    <!-- One pill slides between the equal-width options. -->
    <span
      aria-hidden="true"
      class="pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-white shadow-button-light transition-transform duration-320 ease-out motion-reduce:transition-none"
      :style="{ transform: `translateX(${selectedIndex * 100}%)` }"
    />
    <NuxtLink
      v-for="option in OPTIONS"
      :key="option.code"
      :to="switchLocalePath(option.code)"
      :hreflang="option.code"
      :lang="option.code"
      :aria-label="option.label"
      :aria-current="locale === option.code ? 'true' : undefined"
      class="relative rounded-full px-3 py-2 text-center transition-colors duration-150 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      :class="
        selected === option.code
          ? 'text-neutral-950'
          : 'text-neutral-500 hover:text-neutral-950'
      "
      @click="selected = option.code"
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

// Moves on click, before the new language loads, then follows the locale.
const selected = ref<string>(locale.value);
watch(locale, (value) => {
  selected.value = value;
});
const selectedIndex = computed(() =>
  Math.max(
    0,
    OPTIONS.findIndex((option) => option.code === selected.value)
  )
);
</script>
