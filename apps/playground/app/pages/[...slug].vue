<template>
  <!-- Desktop: apps side by side in windows. -->
  <div v-if="desktop" class="flex h-dvh flex-col bg-neutral-100">
    <PlayTopBar />
    <div class="flex min-h-0 flex-1">
      <PlayDock @pick="pick" />
      <main
        ref="workspace"
        class="ledger-grid relative flex min-w-0 flex-1 gap-5 overflow-x-auto p-5"
        @dragover="drag.onDragover"
        @drop="drag.onDrop"
      >
        <div
          v-if="store.open.length === 0"
          class="relative m-auto w-full max-w-xl"
        >
          <h1
            class="text-[28px] leading-tight font-semibold tracking-[-0.025em] text-balance text-neutral-950"
          >
            {{ t("shell.emptyTitle") }}
          </h1>
          <PlayAppTiles class="mt-6" @pick="pick" />
        </div>
        <template v-else>
          <h1 class="sr-only">Playground</h1>
          <!-- Windows sit on a grid in the order of the open apps; the DOM
               keeps one order, so moving a window never restarts its app. -->
          <TransitionGroup
            tag="div"
            move-class="window-move"
            class="grid h-full w-full grid-rows-[minmax(0,max-content)_minmax(0,max-content)_minmax(0,1fr)] gap-5"
            :style="{ gridTemplateColumns: layout.columns }"
          >
            <div
              v-for="app in shown"
              :key="app"
              :data-window="app"
              class="relative flex min-h-0 min-w-0 flex-col rounded-2xl transition-[opacity,outline-color] duration-150"
              :class="[
                phoneLayout(app) ? 'self-start' : '',
                PANELS.has(app) ? 'max-h-full self-start' : '',
                drag.dragged.value === app ? 'opacity-50' : '',
                drag.over.value === app
                  ? 'outline-2 outline-offset-4 outline-brand outline-dashed'
                  : 'outline-transparent',
              ]"
              :style="layout.places[app]"
            >
              <PlayPhoneWindow
                v-if="app === 'bluewallet'"
                id="window-bluewallet"
                app="bluewallet"
                :title="t('apps.bluewallet.name')"
                :height="phoneHeight"
                @close="closeApp('bluewallet')"
              >
                <BwApp />
              </PlayPhoneWindow>
              <PlayPhoneWindow
                v-else-if="app === 'bevolut'"
                id="window-bevolut"
                app="bevolut"
                :title="t('apps.bevolut.name')"
                :height="phoneHeight"
                dark
                immersive
                @close="closeApp('bevolut')"
              >
                <BevolutApp />
              </PlayPhoneWindow>
              <PlayPhoneWindow
                v-else-if="
                  app === 'blockstream' && blockstreamLayout === 'mobile'
                "
                id="window-blockstream"
                app="blockstream"
                :title="t('apps.blockstream.name')"
                :height="phoneHeight"
                :dark="!blockstreamStatusLight"
                @close="closeApp('blockstream')"
              >
                <template #actions>
                  <BlockstreamLayoutSwitch />
                </template>
                <BlockstreamApp layout="mobile" />
              </PlayPhoneWindow>
              <PlayDesktopWindow
                v-else-if="
                  app === 'blockstream' && blockstreamLayout === 'desktop'
                "
                id="window-blockstream"
                app="blockstream"
                :name="t('apps.blockstream.name')"
                title="Blockstream"
                class="flex-1"
                @close="closeApp('blockstream')"
              >
                <template #actions>
                  <BlockstreamLayoutSwitch />
                </template>
                <BlockstreamApp layout="desktop" />
              </PlayDesktopWindow>
              <PlayPanel
                v-else-if="app === 'blockstream'"
                id="window-blockstream"
                app="blockstream"
                :title="t('apps.blockstream.name')"
                class="flex-1"
                @close="closeApp('blockstream')"
              >
                <BlockstreamLayoutChooser />
              </PlayPanel>
              <PlayPanel
                v-else-if="app === 'jade'"
                id="window-jade"
                app="jade"
                :title="t('apps.jade.name')"
                class="flex-1"
                @close="closeApp('jade')"
              >
                <JadeApp />
              </PlayPanel>
              <PlayPanel
                v-else-if="app === 'faucet'"
                id="window-faucet"
                app="faucet"
                :title="t('apps.faucet.name')"
                class="flex-1"
                @close="closeApp('faucet')"
              >
                <FaucetApp />
              </PlayPanel>
              <PlayPanel
                v-else-if="app === 'miner'"
                id="window-miner"
                app="miner"
                :title="t('apps.miner.name')"
                class="flex-1"
                @close="closeApp('miner')"
              >
                <MinerApp />
              </PlayPanel>
              <PlayDesktopWindow
                v-else-if="app === 'sparrow'"
                id="window-sparrow"
                app="sparrow"
                :name="t('apps.sparrow.name')"
                title="Sparrow"
                class="flex-1"
                @close="closeApp('sparrow')"
              >
                <SparrowApp />
              </PlayDesktopWindow>
              <PlayBrowserFrame
                v-else
                id="window-mempool"
                :title="t('apps.mempool.name')"
                :url="`mempool.space/playground${mempoolPath === '/' ? '' : mempoolPath}`"
                class="flex-1"
                @close="closeApp('mempool')"
              >
                <MempoolApp :path="mempoolPath" @navigate="openExplorer" />
              </PlayBrowserFrame>
            </div>
          </TransitionGroup>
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
          :to="localePath('/')"
          class="inline-flex h-9 items-center gap-1 rounded-full pr-3 pl-2 text-[14px] font-medium text-neutral-950 transition-colors duration-100 hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-brand"
        >
          <svg
            viewBox="0 0 20 20"
            class="size-4.5 text-neutral-500"
            fill="currentColor"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="6.5" height="6.5" rx="1.8" />
            <rect x="11.5" y="2" width="6.5" height="6.5" rx="1.8" />
            <rect x="2" y="11.5" width="6.5" height="6.5" rx="1.8" />
            <rect x="11.5" y="11.5" width="6.5" height="6.5" rx="1.8" />
          </svg>
          {{ t("shell.appsShort") }}
        </NuxtLink>
        <h1 class="sr-only">{{ t(`apps.${routeApp}.name`) }}</h1>
        <span
          class="ml-auto truncate rounded-full bg-brand-soft px-2 py-0.5 font-mono text-[10px] font-medium tracking-[0.1em] text-[#8a5300] uppercase"
        >
          {{ t("shell.playShort") }}
        </span>
        <PlayNetworkStatus compact class="shrink-0" />
      </header>
      <div
        class="relative min-h-0 flex-1"
        :class="
          routeApp === 'faucet' || routeApp === 'miner' || routeApp === 'jade'
            ? 'overflow-y-auto'
            : ''
        "
      >
        <div
          v-if="routeApp === 'bluewallet'"
          class="mx-auto h-full max-w-[430px] sm:border-x sm:border-black/6"
        >
          <BwApp />
        </div>
        <div
          v-else-if="routeApp === 'bevolut'"
          class="mx-auto h-full max-w-[430px]"
        >
          <BevolutApp />
        </div>
        <!-- A phone always gets the mobile app. -->
        <div
          v-else-if="routeApp === 'blockstream'"
          class="mx-auto h-full max-w-[430px] sm:border-x sm:border-black/6"
        >
          <BlockstreamApp layout="mobile" />
        </div>
        <JadeApp v-else-if="routeApp === 'jade'" class="mx-auto max-w-xl" />
        <MempoolApp
          v-else-if="routeApp === 'mempool'"
          :path="mempoolPath"
          @navigate="openExplorer"
        />
        <!-- Sparrow is a desktop app: on a phone it keeps its width and
             scrolls sideways. -->
        <div v-else-if="routeApp === 'sparrow'" class="flex h-full flex-col">
          <p
            class="shrink-0 border-b border-black/6 bg-brand-soft px-4 py-2 text-[13px] text-[#8a5300]"
          >
            {{ t("sparrow.desktopOnly") }}
          </p>
          <div class="min-h-0 flex-1 overflow-x-auto">
            <div class="h-full min-w-[860px]">
              <SparrowApp />
            </div>
          </div>
        </div>
        <FaucetApp v-else-if="routeApp === 'faucet'" class="mx-auto max-w-xl" />
        <MinerApp v-else class="mx-auto max-w-xl" />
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
        <h1
          class="text-[26px] leading-tight font-semibold tracking-[-0.025em] text-balance text-neutral-950"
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

// One workspace for every app URL and both languages: opening an app or
// switching language updates it instead of remounting every app in it.
definePageMeta({ key: "workspace" });

const { t } = useI18n();
const route = useRoute();
const localePath = useLocalePath();
const store = usePlaygroundStore();
const { closeApp, desktop, isOpen, mempoolPath, openApp, openExplorer } =
  useShell();

useSeoMeta({
  description: () => t("seo.description"),
  ogDescription: () => t("seo.description"),
  ogTitle: () => t("seo.title"),
  title: () => t("seo.title"),
});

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
      await navigateTo(localePath("/"), { replace: true });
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

const drag = useWindowDrag();

/** Open apps in a fixed order, for the DOM. */
const shown = computed(() => APP_IDS.filter((app) => isOpen(app)));

const PANELS = new Set<AppId>(["faucet", "miner", "jade"]);

const blockstreamLayout = computed(() => store.value.blockstream.layout);
const blockstreamStatusLight = useBlockstreamStatusLight();

/** Apps that sit in a phone frame, as tall as their content. */
function phoneLayout(app: AppId): boolean {
  return (
    app === "bluewallet" ||
    app === "bevolut" ||
    (app === "blockstream" && blockstreamLayout.value === "mobile")
  );
}

/**
 * Columns follow the order of the open apps. The faucet, the miner and
 * Jade share a column, one above the other, when they sit next to each
 * other. They take the first two rows, which are only as tall as their
 * content (and share the height when it runs out); the phones, mempool and
 * the desktop apps span all three.
 */
const layout = computed(() => {
  const groups: AppId[][] = [];
  for (const app of store.value.open) {
    const last = groups.at(-1);
    const first = last?.[0];
    if (last?.length === 1 && first && PANELS.has(first) && PANELS.has(app)) {
      last.push(app);
    } else {
      groups.push([app]);
    }
  }
  const places: Partial<Record<AppId, Record<string, string>>> = {};
  const columns = groups.map((group, index) => {
    const column = String(index + 1);
    for (const [row, app] of group.entries()) {
      places[app] = {
        gridColumn: column,
        gridRow: PANELS.has(app) ? String(row + 1) : "1 / -1",
      };
    }
    const first = group[0];
    if (first && phoneLayout(first)) {
      return "max-content";
    }
    if (first === "blockstream") {
      return blockstreamLayout.value === "desktop"
        ? "minmax(820px, 1.3fr)"
        : "minmax(340px, 420px)";
    }
    // Jade's screen keeps its real pixels when there is room: the
    // column fits the whole device (488px) and its padding.
    if (group.includes("jade")) {
      return "minmax(400px, 528px)";
    }
    if (first === "mempool") {
      return "minmax(420px, 1fr)";
    }
    if (first === "sparrow") {
      return "minmax(860px, 1.4fr)";
    }
    return isOpen("mempool")
      ? "clamp(320px, 26vw, 380px)"
      : "minmax(340px, 520px)";
  });
  return { columns: columns.join(" "), places };
});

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
  Math.round(Math.min(866, Math.max(560, workspaceHeight.value - 36)))
);

async function pick(app: AppId) {
  await openApp(app);
}
</script>

<style>
.window-move {
  transition: transform 320ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (prefers-reduced-motion: reduce) {
  .window-move {
    transition: none;
  }
}
</style>
