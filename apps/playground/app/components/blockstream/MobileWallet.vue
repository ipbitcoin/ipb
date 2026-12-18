<template>
  <div class="flex h-full flex-col">
    <div class="flex h-14 shrink-0 items-center gap-2 px-3">
      <button
        type="button"
        class="flex min-w-0 cursor-pointer items-center gap-2 rounded-full py-1.5 pr-3 pl-2 transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        :aria-label="
          t('blockstream.wallet.switch', { name: app.wallet.value?.name ?? '' })
        "
        @click="app.reset([{ name: 'wallets' }])"
      >
        <span
          class="grid size-8 shrink-0 place-items-center rounded-full bg-[#262626]"
        >
          <BlockstreamIcon
            :name="app.wallet.value?.device ? 'device' : 'phone'"
            class="size-4"
          />
        </span>
        <span class="truncate text-[15px] font-semibold">{{
          app.wallet.value?.name
        }}</span>
        <BlockstreamIcon
          name="chevronDown"
          class="size-4 shrink-0 text-white/60"
        />
      </button>
      <span class="flex-1" />
      <button
        v-if="tab === 'home'"
        type="button"
        class="grid size-10 cursor-pointer place-items-center rounded-full text-white/85 transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        :aria-label="
          format.hidden.value
            ? t('blockstream.home.show')
            : t('blockstream.home.hide')
        "
        :aria-pressed="format.hidden.value"
        @click="toggleHidden"
      >
        <BlockstreamIcon
          :name="format.hidden.value ? 'eyeSlash' : 'eye'"
          class="size-6"
        />
      </button>
      <button
        v-if="tab === 'settings'"
        type="button"
        class="grid size-10 cursor-pointer place-items-center rounded-full text-white/85 transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        :aria-label="t('blockstream.appSettings.title')"
        @click="app.push({ name: 'appSettings' })"
      >
        <BlockstreamIcon name="sliders" class="size-6" />
      </button>
    </div>

    <div :key="tab" class="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
      <h1
        tabindex="-1"
        class="text-[26px] font-bold outline-none"
        :class="tab === 'home' ? 'sr-only' : 'mt-1 mb-4'"
      >
        {{ titles[tab] }}
      </h1>
      <BlockstreamHomeTab v-if="tab === 'home'" />
      <BlockstreamTransactTab v-else-if="tab === 'transact'" />
      <BlockstreamSecurityTab v-else-if="tab === 'security'" />
      <BlockstreamSettingsTab v-else />
    </div>

    <nav
      class="shrink-0 border-t border-[#262626] bg-[#101115] px-2 pt-1.5 pb-2"
      :aria-label="t('blockstream.tabs.label')"
    >
      <ul class="grid grid-cols-4">
        <li v-for="item in items" :key="item.tab">
          <button
            type="button"
            class="relative flex w-full cursor-pointer flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-semibold transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
            :class="
              tab === item.tab
                ? 'text-[#00BCFF]'
                : 'text-white/60 hover:text-white'
            "
            :aria-current="tab === item.tab ? 'page' : undefined"
            @click="app.openTab(item.tab)"
          >
            <span class="relative">
              <BlockstreamIcon :name="item.icon" class="size-6" />
              <span
                v-if="item.tab === 'security' && needsBackup"
                class="absolute -top-0.5 -right-1 size-2 rounded-full bg-[#FF6467]"
                :aria-label="t('blockstream.security.notBackedUp')"
                role="img"
              />
            </span>
            {{ item.label }}
          </button>
        </li>
      </ul>
    </nav>

    <BlockstreamWelcomeSheet />
  </div>
</template>

<script setup lang="ts">
import type { BlockstreamTab } from "~/composables/useBlockstream";
import type { BlockstreamIcon } from "~/utils/blockstream";

/** A wallet on the phone: four tabs and the bar to switch between them. */
defineProps<{ tab: BlockstreamTab }>();
const { t } = useI18n();
const app = useBlockstream();
const store = usePlaygroundStore();
const format = useBlockstreamFormat();

const titles = computed<Record<BlockstreamTab, string>>(() => ({
  home: t("blockstream.tabs.home"),
  security: t("blockstream.tabs.security"),
  settings: t("blockstream.tabs.settings"),
  transact: t("blockstream.tabs.transact"),
}));

const items = computed<
  { tab: BlockstreamTab; label: string; icon: BlockstreamIcon }[]
>(() => [
  { icon: "house", label: titles.value.home, tab: "home" },
  { icon: "transact", label: titles.value.transact, tab: "transact" },
  { icon: "shieldCheck", label: titles.value.security, tab: "security" },
  { icon: "gear", label: titles.value.settings, tab: "settings" },
]);

const needsBackup = computed(
  () =>
    app.wallet.value && !app.wallet.value.device && !app.wallet.value.backedUp
);

function toggleHidden() {
  store.value.blockstream.hideBalance = !store.value.blockstream.hideBalance;
}
</script>
