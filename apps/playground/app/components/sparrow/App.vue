<template>
  <!-- Sparrow ships in English only, so its own words stay English here
       too; the playground's notes around it follow the site's language. -->
  <div
    class="sparrow relative flex h-full min-h-0 flex-col overflow-hidden"
    lang="en"
    @keydown="onShortcut"
  >
    <!-- While a dialog is up, the window behind it takes no input. -->
    <SparrowMenuBar :inert="blocked" @refresh="refresh" />
    <div
      v-if="reset.notice.value"
      :inert="blocked"
      class="flex items-center gap-2 border-b border-[#e0c96a] bg-[#fff6cf] px-3 py-1.5 text-[12px] text-[#6b5400]"
      role="status"
      :lang="locale"
    >
      <SparrowIcon name="info" class="text-[13px]" />
      <p class="flex-1">{{ t("sparrow.reset") }}</p>
      <button type="button" class="sp-btn" @click="reset.dismiss()">
        {{ t("sparrow.dismiss") }}
      </button>
    </div>

    <div class="relative flex min-h-0 flex-1 flex-col" :inert="blocked">
      <template v-if="actions.tabs.value.length > 0">
        <div
          class="flex h-[30px] shrink-0 items-end gap-0.5 overflow-x-auto border-b border-(--sp-border) bg-linear-to-b from-[#e4e4e4] to-[#d6d6d6] px-1.5"
          role="tablist"
          aria-label="Open wallets and transactions"
        >
          <div
            v-for="tab in actions.tabs.value"
            :key="tab.id"
            class="relative -mb-px flex h-[26px] max-w-60 shrink-0 items-center gap-1.5 rounded-t-[4px] border border-(--sp-border) pr-1 pl-2.5"
            :class="
              tab.id === current?.id
                ? 'z-1 border-b-(--sp-bg) bg-(--sp-bg)'
                : 'bg-linear-to-b from-[#ececec] to-[#d4d4d4] text-[#4a4a4a]'
            "
          >
            <button
              :id="`sp-tab-${tab.id}`"
              type="button"
              role="tab"
              class="flex min-w-0 items-center gap-1.5 outline-none focus-visible:underline"
              :aria-selected="tab.id === current?.id"
              :aria-controls="`sp-panel-${tab.id}`"
              :tabindex="tab.id === current?.id ? 0 : -1"
              @click="sparrow.selected.value = tab.id"
              @keydown.right.prevent="step(1)"
              @keydown.left.prevent="step(-1)"
            >
              <SparrowIcon
                v-if="tab.kind === 'wallet' && tab.locked"
                name="lock"
                class="text-[10px]"
              />
              <span class="truncate">{{ tab.name }}</span>
            </button>
            <button
              type="button"
              class="grid size-4 shrink-0 place-items-center rounded-[3px] text-[#6b6b6b] hover:bg-black/10 hover:text-black focus-visible:outline-1 focus-visible:outline-(--sp-focus)"
              :aria-label="`Close ${tab.name}`"
              @click="actions.closeTab(tab.id)"
            >
              <SparrowIcon name="times" class="text-[9px]" />
            </button>
          </div>
        </div>
        <div
          v-if="current"
          :id="`sp-panel-${current.id}`"
          :key="current.id"
          role="tabpanel"
          :aria-labelledby="`sp-tab-${current.id}`"
          class="relative flex min-h-0 flex-1"
        >
          <SparrowTransactionTab
            v-if="current.kind === 'tx'"
            :tab-id="current.id"
          />
          <SparrowLockedWallet
            v-else-if="current.kind === 'wallet' && current.locked"
            :wallet-id="current.id"
          />
          <SparrowWallet v-else :wallet-id="current.id" />
        </div>
      </template>
      <SparrowEmpty v-else />
    </div>

    <SparrowStatusBar :message="message" :inert="blocked" />

    <SparrowNotices />

    <SparrowWelcomeDialog v-if="dialogs.welcome.current.value" />
    <SparrowAboutDialog v-if="dialogs.about.current.value" />
    <SparrowPreferencesDialog v-if="dialogs.preferences.current.value" />
    <SparrowOpenWalletDialog v-if="dialogs.open.current.value" />
    <SparrowWalletNameDialog
      v-if="dialogs.name.current.value"
      :rename="dialogs.name.current.value.props.rename"
    />
    <SparrowKeystoreDialog
      v-if="dialogs.keystore.current.value"
      :initial="dialogs.keystore.current.value.props.source"
    />
    <SparrowDeviceDialog
      v-if="dialogs.device.current.value"
      :task="dialogs.device.current.value.props"
    />
    <SparrowSeedDialog
      v-if="dialogs.seed.current.value"
      v-bind="dialogs.seed.current.value.props"
    />
    <SparrowTextDialog
      v-if="dialogs.text.current.value"
      v-bind="dialogs.text.current.value.props"
    />
    <SparrowScanDialog v-if="dialogs.scan.current.value" />
    <SparrowQrDialog
      v-if="dialogs.qr.current.value"
      v-bind="dialogs.qr.current.value.props"
    />
    <SparrowPasswordDialog
      v-if="dialogs.password.current.value"
      v-bind="dialogs.password.current.value.props"
    />
    <SparrowAlertDialog
      v-if="dialogs.alert.current.value"
      v-bind="dialogs.alert.current.value.props"
    />
  </div>
</template>

<script setup lang="ts">
const { t, locale } = useI18n();
const store = usePlaygroundStore();
const sparrow = useSparrow();
const { dialogs } = sparrow;
const actions = useSparrowActions();
const reset = useChainReset("sparrow");
// Open forms and transaction tabs belong to the chain that is gone.
watch(
  () => reset.notice.value,
  (shown) => {
    if (shown) {
      sparrow.resetSession();
    }
  }
);
const current = computed(() => actions.current.value);
const blocked = computed(() =>
  Object.values(dialogs).some((dialog) => dialog.current.value !== null)
);

// Opened wallets follow the server from the start.
useSparrowWallets();
useSparrowNotifications();

/** A passing line in the status bar, as after a refresh. */
const message = ref("");
let messageTimer: ReturnType<typeof setTimeout> | undefined;
function refresh() {
  const name = actions.currentWallet.value?.name;
  message.value = name ? `Finished loading wallet ${name}` : "";
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => {
    message.value = "";
  }, 4000);
}
onBeforeUnmount(() => clearTimeout(messageTimer));

// Menu shortcuts work while focus is in Sparrow's window, not elsewhere
// on the page, and not under a dialog.
const shortcuts = useSparrowShortcuts();
function onShortcut(event: KeyboardEvent) {
  const action = blocked.value ? null : shortcuts.match(event);
  if (!action) {
    return;
  }
  event.preventDefault();
  if (action === "open") {
    actions.openWallet();
  } else if (action === "settings") {
    dialogs.preferences.open(null);
  } else if (action === "hide") {
    store.value.sparrow.hideAmounts = !store.value.sparrow.hideAmounts;
  } else if (action === "refresh" && actions.currentWallet.value) {
    refresh();
  } else if (action === "lock") {
    actions.lockWallet();
  }
}

function step(by: number) {
  const tabs = actions.tabs.value;
  const index = tabs.findIndex((tab) => tab.id === current.value?.id);
  const next = tabs[(index + by + tabs.length) % tabs.length];
  if (next) {
    sparrow.selected.value = next.id;
    nextTick(() =>
      document.querySelector<HTMLElement>(`#sp-tab-${next.id}`)?.focus()
    );
  }
}

// The first time, Sparrow introduces itself.
onMounted(async () => {
  if (!store.value.sparrow.introduced) {
    await dialogs.welcome.open(null);
    store.value.sparrow.introduced = true;
  }
});
</script>
