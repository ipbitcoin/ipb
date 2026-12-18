<template>
  <div class="flex h-full flex-col">
    <header
      class="flex h-16 shrink-0 items-center gap-3 border-b border-[#262626] px-6"
    >
      <h1
        tabindex="-1"
        class="min-w-0 flex-1 truncate text-[18px] outline-none"
      >
        <span class="font-bold">{{ sections[tab] }}</span>
        <span class="text-white/45"> / </span>
        <span class="text-white/75">{{ app.wallet.value?.name }}</span>
      </h1>
      <button
        type="button"
        class="grid size-10 cursor-pointer place-items-center rounded-full text-white/80 transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        :aria-label="
          t('blockstream.wallets.options', {
            name: app.wallet.value?.name ?? '',
          })
        "
        @click="options = true"
      >
        <BlockstreamIcon name="dots" class="size-5" />
      </button>
    </header>

    <div
      class="flex shrink-0 flex-wrap items-stretch gap-3 border-b border-[#262626] px-6 py-4"
    >
      <section
        class="min-w-[200px] flex-1 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3"
        :aria-labelledby="`${id}-balance`"
      >
        <div class="flex items-center gap-2">
          <h2 :id="`${id}-balance`" class="text-[13px] text-white/60">
            {{ t("blockstream.home.total") }}
          </h2>
          <button
            type="button"
            class="grid size-7 cursor-pointer place-items-center rounded-full text-white/70 transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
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
              class="size-4"
            />
          </button>
        </div>
        <p
          class="mt-0.5 text-[22px] leading-tight font-bold"
          aria-live="polite"
        >
          {{ format.amount(runtime?.balance.value ?? 0) }}
        </p>
        <p class="text-[13px] text-white/60">
          {{ format.fiat(runtime?.balance.value ?? 0) }}
        </p>
      </section>

      <section
        v-if="device"
        class="min-w-[180px] rounded-lg border border-[#262626] bg-[#181818] px-4 py-3"
        :aria-labelledby="`${id}-jade`"
      >
        <h2
          :id="`${id}-jade`"
          class="flex items-center gap-2 text-[13px] text-white/60"
        >
          <BlockstreamIcon name="device" class="size-4" />
          {{ device.serial ? `Jade ${device.serial}` : "Jade" }}
        </h2>
        <p class="mt-1 flex items-center gap-2 text-[15px] font-semibold">
          <span
            class="size-2 rounded-full"
            :class="statusDot"
            aria-hidden="true"
          />
          {{ statusText }}
        </p>
        <BlockstreamButton
          v-if="!jade.linked.value && device.connection === 'bluetooth'"
          class="mt-1 -ml-1"
          size="small"
          variant="link"
          @click="jade.reconnect()"
        >
          {{ t("blockstream.jade.connect") }}
        </BlockstreamButton>
      </section>

      <div class="flex flex-wrap items-center gap-2">
        <BlockstreamButton icon="send" size="medium" @click="send.start()">
          {{ t("blockstream.home.send") }}
        </BlockstreamButton>
        <BlockstreamButton
          icon="receive"
          size="medium"
          variant="outline"
          @click="app.push({ name: 'receive' })"
        >
          {{ t("blockstream.home.receive") }}
        </BlockstreamButton>
        <BlockstreamButton icon="cart" size="medium" variant="dark" unavailable>
          {{ t("blockstream.home.buy") }}
        </BlockstreamButton>
        <BlockstreamButton icon="swap" size="medium" variant="dark" unavailable>
          {{ t("blockstream.home.swap") }}
        </BlockstreamButton>
      </div>
    </div>

    <div :key="tab" class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto max-w-[760px] px-6 py-6">
        <BlockstreamHomeTab v-if="tab === 'home'" />
        <BlockstreamDesktopTransactions v-else-if="tab === 'transact'" />
        <BlockstreamSecurityTab v-else-if="tab === 'security'" />
        <BlockstreamSettingsTab v-else />
      </div>
    </div>

    <BlockstreamSheet
      v-model:open="options"
      :title="app.wallet.value?.name ?? ''"
    >
      <div class="flex flex-col gap-2">
        <BlockstreamRow
          icon="pencil"
          :title="t('blockstream.rename.title')"
          @click="rename"
        />
        <BlockstreamRow
          icon="signOut"
          danger
          :chevron="false"
          :title="t('blockstream.settings.logout')"
          @click="app.logout()"
        />
      </div>
    </BlockstreamSheet>
    <BlockstreamRenameSheet
      v-model:open="renaming"
      :wallet-id="app.wallet.value?.id ?? ''"
    />
    <BlockstreamWelcomeSheet />
  </div>
</template>

<script setup lang="ts">
import type { BlockstreamTab } from "~/composables/useBlockstream";

/** A wallet on the computer: its header, balance bar and the page below. */
defineProps<{ tab: BlockstreamTab }>();
const { t } = useI18n();
const app = useBlockstream();
const send = useBlockstreamSend();
const jade = useBlockstreamJade();
const store = usePlaygroundStore();
const format = useBlockstreamFormat();
const id = useId();
const options = ref(false);
const renaming = ref(false);

const runtime = computed(() => app.runtime.value);
const device = computed(() => app.wallet.value?.device ?? null);

const sections = computed<Record<BlockstreamTab, string>>(() => ({
  home: t("blockstream.tabs.home"),
  security: t("blockstream.tabs.security"),
  settings: t("blockstream.tabs.settings"),
  transact: t("blockstream.desktop.transactions"),
}));

const statusText = computed(() => {
  if (device.value?.connection === "qr") {
    return t("blockstream.jade.airgapped");
  }
  return jade.linked.value
    ? t("blockstream.jade.connected")
    : t("blockstream.jade.disconnected");
});
const statusDot = computed(() => {
  if (device.value?.connection === "qr") {
    return "bg-[#00BCFF]";
  }
  return jade.linked.value ? "bg-[#05DF72]" : "bg-white/40";
});

function toggleHidden() {
  store.value.blockstream.hideBalance = !store.value.blockstream.hideBalance;
}

function rename() {
  options.value = false;
  renaming.value = true;
}
</script>
