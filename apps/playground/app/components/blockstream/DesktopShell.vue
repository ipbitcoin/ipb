<template>
  <div class="flex h-full">
    <nav
      class="flex w-[200px] shrink-0 flex-col border-r border-[#262626] bg-[#181818] py-5"
      :aria-label="t('blockstream.desktop.navigation')"
    >
      <div class="px-5 pb-6">
        <BlockstreamLogo class="h-7 w-auto" />
      </div>
      <ul v-if="session" class="flex flex-col gap-1">
        <li v-for="item in walletItems" :key="item.tab">
          <button
            type="button"
            class="relative flex h-11 w-full cursor-pointer items-center gap-3 px-5 text-left text-[15px] font-medium transition-colors duration-100 hover:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4FD1FF]"
            :class="selected === item.tab ? 'text-white' : 'text-white/65'"
            :aria-current="selected === item.tab ? 'page' : undefined"
            @click="openTab(item.tab)"
          >
            <BlockstreamIcon :name="item.icon" class="size-5 shrink-0" />
            {{ item.label }}
            <span
              v-if="item.tab === 'security' && needsBackup"
              class="size-2 rounded-full bg-[#FF6467]"
              :aria-label="t('blockstream.security.notBackedUp')"
            />
            <span
              v-if="selected === item.tab"
              aria-hidden="true"
              class="absolute inset-y-2 right-0 w-[3px] rounded-l bg-[#00BCFF]"
            />
          </button>
        </li>
      </ul>
      <div class="flex-1" />
      <ul class="flex flex-col gap-1">
        <li v-for="item in appItems" :key="item.key">
          <button
            type="button"
            class="relative flex h-11 w-full cursor-pointer items-center gap-3 px-5 text-left text-[15px] font-medium transition-colors duration-100 hover:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4FD1FF]"
            :class="selected === item.key ? 'text-white' : 'text-white/65'"
            :aria-current="selected === item.key ? 'page' : undefined"
            @click="item.go()"
          >
            <BlockstreamIcon :name="item.icon" class="size-5 shrink-0" />
            {{ item.label }}
            <span
              v-if="selected === item.key"
              aria-hidden="true"
              class="absolute inset-y-2 right-0 w-[3px] rounded-l bg-[#00BCFF]"
            />
          </button>
        </li>
      </ul>
    </nav>

    <main class="relative min-w-0 flex-1 overflow-hidden">
      <div
        :key="pageKey"
        class="absolute inset-0 flex flex-col overflow-hidden"
      >
        <BlockstreamDesktopWallet
          v-if="page.name === 'wallet'"
          :tab="page.tab"
        />
        <BlockstreamScreen v-else :route="page" />
      </div>

      <Transition
        enter-active-class="transition-opacity duration-200 ease-out"
        leave-active-class="transition-opacity duration-150 ease-out"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <div
          v-if="drawerTop"
          class="absolute inset-0 z-30 bg-black/55"
          @click.self="closeDrawer"
          @keydown.esc="closeDrawer"
        >
          <aside
            ref="drawer"
            role="dialog"
            aria-modal="true"
            :aria-label="t('blockstream.desktop.drawer')"
            class="bs-drawer absolute inset-y-0 right-0 flex w-[440px] max-w-[94%] flex-col border-l border-[#262626] bg-[#151719] shadow-[-24px_0_48px_-24px_rgb(0_0_0/0.8)]"
          >
            <BlockstreamDrawerFrame :key="drawerKey" :route="drawerTop" />
          </aside>
        </div>
      </Transition>
    </main>
  </div>
</template>

<script setup lang="ts">
import type {
  BlockstreamRoute,
  BlockstreamTab,
} from "~/composables/useBlockstream";
import { DRAWER_ROUTES } from "~/composables/useBlockstream";
import type { BlockstreamIcon } from "~/utils/blockstream";

/**
 * The computer layout: a sidebar, the page, and Send, Receive and the
 * rest in a drawer from the right, over the page.
 */
const { t } = useI18n();
const app = useBlockstream();
const { session, stack, openTab, closeDrawer } = app;
const drawer = useTemplateRef("drawer");

/** The last full page in the stack; whatever is above it is the drawer. */
const pageIndex = computed(() => {
  for (let index = stack.value.length - 1; index >= 0; index -= 1) {
    if (!DRAWER_ROUTES.has(stack.value[index]?.name ?? "wallets")) {
      return index;
    }
  }
  return 0;
});
const page = computed<BlockstreamRoute>(
  () => stack.value[pageIndex.value] ?? { name: "wallets" }
);
const drawerTop = computed(() =>
  stack.value.length - 1 > pageIndex.value ? stack.value.at(-1) : undefined
);
const pageKey = computed(() => `${pageIndex.value}:${page.value.name}`);
const drawerKey = computed(
  () => `${stack.value.length}:${drawerTop.value?.name ?? ""}`
);

const needsBackup = computed(
  () =>
    app.wallet.value && !app.wallet.value.device && !app.wallet.value.backedUp
);

const walletItems = computed<
  { tab: BlockstreamTab; label: string; icon: BlockstreamIcon }[]
>(() => [
  { icon: "house", label: t("blockstream.tabs.home"), tab: "home" },
  {
    icon: "transact",
    label: t("blockstream.desktop.transactions"),
    tab: "transact",
  },
  {
    icon: "shieldCheck",
    label: t("blockstream.tabs.security"),
    tab: "security",
  },
  { icon: "gear", label: t("blockstream.tabs.settings"), tab: "settings" },
]);

const appItems = computed<
  { key: string; label: string; icon: BlockstreamIcon; go: () => void }[]
>(() => [
  {
    go: () => app.reset([{ name: "wallets" }]),
    icon: "wallet",
    key: "wallets",
    label: t("blockstream.desktop.wallets"),
  },
  {
    go: () => app.push({ name: "appSettings" }),
    icon: "sliders",
    key: "appSettings",
    label: t("blockstream.appSettings.title"),
  },
]);

const selected = computed(() => {
  const name = page.value.name;
  if (name === "wallet" && "tab" in page.value) {
    return page.value.tab;
  }
  if (name === "backup") {
    return "security";
  }
  return name === "wallets" || name === "appSettings" ? name : "";
});

// The drawer takes focus when it opens, and gives it back when it closes.
let opener: Element | null = null;
watch(
  () => Boolean(drawerTop.value),
  async (open) => {
    if (open) {
      opener = document.activeElement;
      await nextTick();
      drawer.value
        ?.querySelector<HTMLElement>("h1")
        ?.focus({ preventScroll: true });
    } else if (opener instanceof HTMLElement && opener.isConnected) {
      opener.focus({ preventScroll: true });
    }
  }
);
watch(drawerKey, async () => {
  await nextTick();
  drawer.value
    ?.querySelector<HTMLElement>("h1")
    ?.focus({ preventScroll: true });
});
</script>

<style scoped>
.bs-drawer {
  animation: bs-drawer-in 280ms cubic-bezier(0.32, 0.72, 0, 1);
}

@keyframes bs-drawer-in {
  from {
    transform: translateX(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .bs-drawer {
    animation: none;
  }
}
</style>
