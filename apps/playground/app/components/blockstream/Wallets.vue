<template>
  <div class="flex h-full flex-col">
    <div
      v-if="!desktop"
      class="flex h-14 shrink-0 items-center justify-between px-5"
    >
      <BlockstreamLogo class="h-6 w-auto" />
      <button
        type="button"
        class="grid size-10 cursor-pointer place-items-center rounded-full text-white/85 transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        :aria-label="t('blockstream.appSettings.title')"
        @click="app.push({ name: 'appSettings' })"
      >
        <BlockstreamIcon name="sliders" class="size-6" />
      </button>
    </div>
    <div
      class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-5"
      :class="desktop && 'pt-8'"
    >
      <h1
        tabindex="-1"
        class="text-[26px] font-bold outline-none"
        :class="desktop ? 'text-[28px]' : 'mt-2'"
      >
        {{ t("blockstream.wallets.title") }}
      </h1>

      <section
        v-for="group in groups"
        :key="group.key"
        class="mt-6"
        :aria-labelledby="`${headingId}-${group.key}`"
      >
        <h2
          :id="`${headingId}-${group.key}`"
          class="mb-2 text-[13px] font-semibold tracking-wide text-white/55 uppercase"
        >
          {{ group.title }}
        </h2>
        <ul class="flex flex-col gap-2">
          <li
            v-for="entry in group.wallets"
            :key="entry.id"
            class="flex items-center rounded-lg border border-[#262626] bg-[#181818] transition-colors duration-100 hover:bg-[#1f1f1f]"
          >
            <button
              type="button"
              class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-l-lg py-3.5 pl-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4FD1FF]"
              @click="app.open(entry.id)"
            >
              <span
                class="grid size-10 shrink-0 place-items-center rounded-full bg-[#262626]"
              >
                <BlockstreamIcon
                  :name="entry.device ? 'device' : 'phone'"
                  class="size-5 text-white/85"
                />
              </span>
              <span class="min-w-0 flex-1">
                <span class="block truncate text-[15px] font-semibold">{{
                  entry.name
                }}</span>
                <span class="block truncate text-[13px] text-white/60">
                  {{ kindOf(entry) }}
                </span>
              </span>
              <span
                v-if="app.session.value?.walletId === entry.id"
                class="shrink-0 rounded-full bg-[#062F4A] px-2 py-0.5 text-[11px] font-semibold text-[#00BCFF]"
              >
                {{ t("blockstream.wallets.open") }}
              </span>
              <span
                v-else-if="!entry.device && entry.attempts === 0"
                class="shrink-0 rounded-full bg-[#460809] px-2 py-0.5 text-[11px] font-semibold text-[#FF6467]"
              >
                {{ t("blockstream.wallets.locked") }}
              </span>
            </button>
            <button
              type="button"
              class="mr-2 grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-white/70 transition-colors duration-100 hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
              :aria-label="
                t('blockstream.wallets.options', { name: entry.name })
              "
              @click="optionsFor = entry.id"
            >
              <BlockstreamIcon name="dots" class="size-5" />
            </button>
          </li>
        </ul>
      </section>

      <div
        class="mt-auto flex flex-col gap-3 pt-8"
        :class="desktop && 'max-w-[360px]'"
      >
        <BlockstreamButton
          block
          icon="plus"
          @click="app.push({ name: 'setup' })"
        >
          {{
            desktop
              ? t("blockstream.wallets.newDesktop")
              : t("blockstream.wallets.new")
          }}
        </BlockstreamButton>
        <BlockstreamButton
          block
          variant="outline"
          @click="app.push({ name: 'jadeIntro' })"
        >
          {{ t("blockstream.welcome.jade") }}
        </BlockstreamButton>
      </div>
    </div>

    <BlockstreamSheet
      :open="Boolean(optionsFor) && !renaming && !removing"
      :title="optionsWallet?.name ?? ''"
      @update:open="finish"
    >
      <div class="flex flex-col gap-2">
        <BlockstreamRow
          icon="pencil"
          :title="t('blockstream.rename.title')"
          @click="renaming = true"
        />
        <BlockstreamRow
          icon="trash"
          danger
          :title="t('blockstream.wallets.remove')"
          @click="removing = true"
        />
      </div>
    </BlockstreamSheet>

    <BlockstreamRenameSheet
      :open="renaming"
      :wallet-id="optionsFor"
      @update:open="finish"
    />

    <BlockstreamSheet
      :open="removing"
      :title="t('blockstream.wallets.removeTitle')"
      @update:open="finish"
    >
      <p class="text-[14px] leading-relaxed text-white/75">
        {{
          optionsWallet?.device
            ? t("blockstream.wallets.removeJade", { name: optionsWallet.name })
            : t("blockstream.wallets.removeMobile", {
                name: optionsWallet?.name ?? "",
              })
        }}
      </p>
      <div class="mt-5 flex flex-col gap-2">
        <BlockstreamButton block variant="danger" @click="remove">
          {{ t("blockstream.wallets.remove") }}
        </BlockstreamButton>
        <BlockstreamButton block variant="link" @click="finish(false)">
          {{ t("blockstream.common.cancel") }}
        </BlockstreamButton>
      </div>
    </BlockstreamSheet>
  </div>
</template>

<script setup lang="ts">
import type { BlockstreamWallet } from "~/composables/usePlaygroundStore";

/** My Wallets: every wallet in the app, mobile ones and Jades. */
const { t } = useI18n();
const app = useBlockstream();
const store = usePlaygroundStore();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");
const headingId = useId();

const optionsFor = ref("");
const renaming = ref(false);
const removing = ref(false);
const optionsWallet = computed(() => app.find(optionsFor.value));

function kindOf(entry: BlockstreamWallet): string {
  if (!entry.device) {
    return t("blockstream.wallets.mobile");
  }
  return entry.device.serial ? `Jade ${entry.device.serial}` : "Jade";
}

/** The computer splits software wallets from hardware ones. */
const groups = computed(() => {
  const wallets = store.value.blockstream.wallets;
  if (!desktop.value) {
    return [{ key: "all", title: t("blockstream.wallets.all"), wallets }];
  }
  return [
    {
      key: "digital",
      title: t("blockstream.wallets.digital"),
      wallets: wallets.filter((entry) => !entry.device),
    },
    {
      key: "hardware",
      title: t("blockstream.wallets.hardware"),
      wallets: wallets.filter((entry) => entry.device),
    },
  ].filter((group) => group.wallets.length > 0);
});

/** Any of the sheets closing ends the options for that wallet. */
function finish(open: boolean) {
  if (!open) {
    renaming.value = false;
    removing.value = false;
    optionsFor.value = "";
  }
}

function remove() {
  const id = optionsFor.value;
  finish(false);
  app.removeWallet(id);
  app.toast("blockstream.wallets.removed");
}
</script>
