<template>
  <button
    type="button"
    class="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium text-neutral-600 transition-colors duration-100 hover:bg-black/6 hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-brand"
    :title="label"
    @click="toggle"
  >
    <svg
      viewBox="0 0 20 20"
      class="size-3.5"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      aria-hidden="true"
    >
      <path
        d="M4 7h11l-3-3M16 13H5l3 3"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
    {{ label }}
  </button>
</template>

<script setup lang="ts">
/** Moves the Blockstream App between its phone and computer layouts. */
const { t } = useI18n();
const store = usePlaygroundStore();
const label = computed(() =>
  store.value.blockstream.layout === "desktop"
    ? t("blockstream.layout.toMobile")
    : t("blockstream.layout.toDesktop")
);

function toggle() {
  store.value.blockstream.layout =
    store.value.blockstream.layout === "desktop" ? "mobile" : "desktop";
}
</script>
