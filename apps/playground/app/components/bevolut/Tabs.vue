<template>
  <div class="relative h-full">
    <div
      ref="scroller"
      class="absolute inset-0 overflow-y-auto"
      @scroll.passive="scrolled = (scroller?.scrollTop ?? 0) > 8"
    >
      <h1 class="sr-only" tabindex="-1">{{ t(`bevolut.tabs.${tab}`) }}</h1>
      <div
        class="relative isolate flex min-h-full flex-col px-4 pt-[calc(var(--bv-top)+56px)] pb-[calc(var(--phone-bottom,0px)+84px)]"
      >
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[560px]"
          :class="BACKDROPS[tab]"
        />
        <BevolutHomeTab v-if="tab === 'home'" :account="account" />
        <BevolutCryptoTab v-else-if="tab === 'crypto'" :account="account" />
        <BevolutOtherTab v-else :tab="tab" />
      </div>
    </div>

    <!-- Pinned: the content slides under it, blurred. -->
    <header
      class="absolute inset-x-0 top-0 z-10 px-4 pt-(--bv-top) transition-[background-color,backdrop-filter] duration-200"
      :class="scrolled ? 'bg-black/55 backdrop-blur-xl' : ''"
    >
      <div class="flex h-14 items-center gap-2.5">
        <button
          type="button"
          class="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-[linear-gradient(135deg,#ff8ad8,#7a5cff)] text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-safe:active:scale-[0.94]"
          :aria-label="t('bevolut.profile.title')"
          @click="push({ name: 'profile' })"
        >
          <BevolutIcon name="profile" class="size-5" />
        </button>
        <button
          type="button"
          class="flex h-10 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-full bg-white/14 px-3.5 text-left text-[15px] text-white/85 backdrop-blur-md transition-colors duration-150 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          @click="push({ name: 'transactions', search: true })"
        >
          <BevolutIcon name="search" class="size-[18px] shrink-0" />
          <span class="truncate">{{ t("bevolut.common.search") }}</span>
        </button>
        <BevolutRoundButton
          icon="bars"
          :label="t('bevolut.asset.open')"
          @click="push({ name: 'asset' })"
        />
        <BevolutRoundButton
          :icon="hidden ? 'eyeOff' : 'eye'"
          :label="t(hidden ? 'bevolut.common.show' : 'bevolut.common.hide')"
          @click="hidden = !hidden"
        />
      </div>
    </header>

    <nav
      class="absolute inset-x-0 bottom-0 z-10 border-t border-white/8 bg-black/70 pb-(--phone-bottom,0px) backdrop-blur-xl"
      :aria-label="t('bevolut.tabs.label')"
    >
      <ul class="grid grid-cols-5 px-1">
        <li v-for="entry in BEVOLUT_TABS" :key="entry">
          <button
            type="button"
            class="flex h-[60px] w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bv-link"
            :class="
              tab === entry ? 'text-white' : 'text-bv-muted hover:text-white'
            "
            :aria-current="tab === entry ? 'page' : undefined"
            @click="select(entry)"
          >
            <BevolutIcon :name="ICONS[entry]" class="size-[23px]" />
            {{ t(`bevolut.tabs.${entry}`) }}
          </button>
        </li>
      </ul>
    </nav>
  </div>
</template>

<script setup lang="ts">
import type { BevolutAccount, BevolutTab } from "~/composables/useBevolut";
import type { BevolutIcon } from "~/utils/bevolut";

defineProps<{ account: BevolutAccount }>();
const { t } = useI18n();
const { push, tab } = useBevolut();
const store = usePlaygroundStore();
const scroller = useTemplateRef<HTMLElement>("scroller");
const scrolled = ref(false);

const hidden = computed({
  get: () => store.value.bevolut.hideBalance,
  set: (value: boolean) => {
    store.value.bevolut.hideBalance = value;
  },
});

const ICONS: Record<BevolutTab, BevolutIcon> = {
  crypto: "bitcoin",
  home: "home",
  invest: "invest",
  payments: "payments",
  points: "points",
};

const BACKDROPS: Record<BevolutTab, string> = {
  crypto:
    "bg-[linear-gradient(180deg,#849bfb_0%,#6879d1_16%,#4b5caa_32%,#27326a_52%,#13163f_72%,#05081a_90%,#000_100%)]",
  home: "bg-[radial-gradient(120%_70%_at_85%_0%,#7a4dff_0%,transparent_60%),linear-gradient(180deg,#2f5bff_0%,#2747d6_20%,#1a2c86_45%,#0a1033_74%,#000_100%)]",
  invest:
    "bg-[linear-gradient(180deg,#44d2e6_0%,#1f859c_32%,#074457_58%,#031a22_82%,#000_100%)]",
  payments:
    "bg-[linear-gradient(180deg,#ff7ac4_0%,#a8458f_30%,#4d1f52_58%,#170a1c_82%,#000_100%)]",
  points:
    "bg-[linear-gradient(180deg,#5b5b66_0%,#3b3b44_32%,#1d1d22_62%,#000_100%)]",
};

function select(entry: BevolutTab) {
  tab.value = entry;
  scroller.value?.scrollTo({ top: 0 });
}
</script>
