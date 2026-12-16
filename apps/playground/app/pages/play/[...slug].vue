<template>
  <!-- Desktop: apps side by side in windows. -->
  <div v-if="desktop" class="flex h-dvh flex-col bg-neutral-100">
    <PlayTopBar />
    <div class="flex min-h-0 flex-1">
      <PlayDock @pick="pick" />
      <main
        ref="workspace"
        class="ledger-grid relative flex min-w-0 flex-1 gap-5 overflow-x-auto p-5"
      >
        <div
          v-if="store.open.length === 0"
          class="relative m-auto w-full max-w-xl"
        >
          <p class="eyebrow">{{ t("shell.eyebrow") }}</p>
          <h1
            class="mt-3 text-[28px] leading-tight font-semibold tracking-[-0.025em] text-balance text-neutral-950"
          >
            {{ t("shell.emptyTitle") }}
          </h1>
          <p
            class="mt-2 mb-6 text-[15px] leading-relaxed text-pretty text-neutral-600"
          >
            {{ t("shell.emptyLead") }}
          </p>
          <PlayAppTiles @pick="pick" />
        </div>
        <template v-else>
          <h1 class="sr-only">Playground</h1>
          <PlayPhoneWindow
            v-if="isOpen('bluewallet')"
            id="window-bluewallet"
            app="bluewallet"
            :title="t('apps.bluewallet.name')"
            :height="phoneHeight"
            class="relative"
            @close="closeApp('bluewallet')"
          >
            <BwApp />
          </PlayPhoneWindow>
          <div
            v-if="isOpen('faucet') || isOpen('miner')"
            class="relative flex w-[380px] shrink-0 flex-col gap-5"
          >
            <PlayPanel
              v-if="isOpen('faucet')"
              id="window-faucet"
              app="faucet"
              :title="t('apps.faucet.name')"
              class="flex-1"
              @close="closeApp('faucet')"
            >
              <FaucetApp />
            </PlayPanel>
            <PlayPanel
              v-if="isOpen('miner')"
              id="window-miner"
              app="miner"
              :title="t('apps.miner.name')"
              class="flex-1"
              @close="closeApp('miner')"
            >
              <MinerApp />
            </PlayPanel>
          </div>
          <PlayBrowserFrame
            v-if="isOpen('mempool')"
            id="window-mempool"
            :title="t('apps.mempool.name')"
            :url="`mempool.space/playground${mempoolPath === '/' ? '' : mempoolPath}`"
            class="relative min-w-[680px] flex-1"
            @close="closeApp('mempool')"
          >
            <MempoolApp :path="mempoolPath" @navigate="openExplorer" />
          </PlayBrowserFrame>
        </template>
      </main>
    </div>
  </div>

  <!-- Phone: one app fills the screen; home lists them. -->
  <div v-else class="flex h-dvh flex-col bg-white">
    <template v-if="routeApp">
      <header
        class="flex h-12 shrink-0 items-center gap-2 border-b border-black/6 pr-3 pl-1"
      >
        <NuxtLink
          :to="localePath('/play')"
          class="inline-flex h-9 items-center gap-1 rounded-full pr-3 pl-2 text-[14px] font-medium text-neutral-950 transition-colors duration-100 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-brand"
        >
          <BwIcon name="back" class="size-5" />
          {{ t("shell.appsShort") }}
        </NuxtLink>
        <h1 class="sr-only">{{ t(`apps.${routeApp}.name`) }}</h1>
        <PlayNetworkStatus compact class="ml-auto" />
      </header>
      <div
        class="relative min-h-0 flex-1"
        :class="
          routeApp === 'faucet' || routeApp === 'miner' ? 'overflow-y-auto' : ''
        "
      >
        <BwApp v-if="routeApp === 'bluewallet'" />
        <MempoolApp
          v-else-if="routeApp === 'mempool'"
          :path="mempoolPath"
          @navigate="openExplorer"
        />
        <FaucetApp v-else-if="routeApp === 'faucet'" />
        <MinerApp v-else />
      </div>
    </template>
    <main
      v-else
      class="ledger-grid flex min-h-0 flex-1 flex-col overflow-y-auto"
    >
      <div class="flex items-center justify-between gap-3 px-5 pt-5">
        <NuxtLink
          :to="localePath('/')"
          class="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
        >
          <PlayLogo />
          <span class="sr-only">{{ t("shell.home") }}</span>
        </NuxtLink>
        <PlayLanguage />
      </div>
      <div class="px-5 pt-8 pb-6">
        <p class="eyebrow">{{ t("shell.eyebrow") }}</p>
        <h1
          class="mt-3 text-[26px] leading-tight font-semibold tracking-[-0.025em] text-balance text-neutral-950"
        >
          {{ t("shell.emptyTitle") }}
        </h1>
        <PlayNetworkStatus compact class="mt-4" />
      </div>
      <div class="px-5 pb-8">
        <PlayAppTiles @pick="pick" />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { APP_IDS } from "~/composables/usePlaygroundStore";
import type { AppId } from "~/composables/usePlaygroundStore";

const { t } = useI18n();
const route = useRoute();
const localePath = useLocalePath();
const store = usePlaygroundStore();
const { closeApp, desktop, isOpen, mempoolPath, openApp, openExplorer } =
  useShell();

useHead({ title: () => `Playground · ${t("shell.title")}` });

const segments = computed(() => {
  const slug = route.params.slug;
  if (Array.isArray(slug)) {
    return slug.filter(Boolean);
  }
  return slug ? [slug] : [];
});

const routeApp = computed<AppId | null>(
  () => APP_IDS.find((id) => id === segments.value[0]) ?? null
);

// The URL opens apps, and for mempool.space it carries the page, so links
// can be shared and back and forward move through the explorer.
watch(
  segments,
  async (value) => {
    if (value.length > 0 && !routeApp.value) {
      await navigateTo(localePath("/play"), { replace: true });
      return;
    }
    const app = routeApp.value;
    if (!app) {
      return;
    }
    if (!store.value.open.includes(app)) {
      store.value.open = [...store.value.open, app];
    }
    if (app === "mempool") {
      mempoolPath.value =
        value.length > 1 ? `/${value.slice(1).join("/")}` : "/";
    }
  },
  { immediate: true }
);

const workspace = useTemplateRef<HTMLElement>("workspace");
const workspaceHeight = ref(0);
let observer: ResizeObserver | undefined;
watch(workspace, (element) => {
  observer?.disconnect();
  if (element) {
    observer = new ResizeObserver(([entry]) => {
      workspaceHeight.value = entry?.contentRect.height ?? 0;
    });
    observer.observe(element);
  }
});
onBeforeUnmount(() => observer?.disconnect());

/** The phone fills the workspace's height, minus its caption. */
const phoneHeight = computed(() =>
  Math.round(Math.min(860, Math.max(560, workspaceHeight.value - 36)))
);

async function pick(app: AppId) {
  if (desktop.value && isOpen(app)) {
    const element = document.querySelector(`#window-${app}`);
    element?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
    return;
  }
  await openApp(app);
}
</script>
