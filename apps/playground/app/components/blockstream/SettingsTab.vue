<template>
  <div class="flex flex-col gap-6">
    <section
      v-for="group in groups"
      :key="group.key"
      :aria-labelledby="`${id}-${group.key}`"
    >
      <h2
        :id="`${id}-${group.key}`"
        class="mb-2 text-[13px] font-semibold tracking-wide text-white/55 uppercase"
      >
        {{ group.title }}
      </h2>
      <div class="flex flex-col gap-2">
        <BlockstreamRow
          v-for="row in group.rows"
          :key="row.key"
          :icon="row.icon"
          :title="row.title"
          :subtitle="row.subtitle ?? ''"
          :value="row.value ?? ''"
          :danger="row.danger ?? false"
          :chevron="Boolean(row.go || row.unavailable) && !row.danger"
          :unavailable="row.unavailable ?? false"
          @click="row.go?.()"
        />
      </div>
    </section>
    <BlockstreamHint>{{ t("blockstream.settings.lesson") }}</BlockstreamHint>

    <BlockstreamRenameSheet
      v-model:open="renaming"
      :wallet-id="app.wallet.value?.id ?? ''"
    />
    <BlockstreamDenominationSheet v-model:open="denomination" />
  </div>
</template>

<script setup lang="ts">
import type { BlockstreamIcon } from "~/utils/blockstream";

/** Settings: the wallet's name, units, logout and the parts left out. */
const { t } = useI18n();
const app = useBlockstream();
const format = useBlockstreamFormat();
const id = useId();
const renaming = ref(false);
const denomination = ref(false);

interface SettingsRow {
  key: string;
  icon: BlockstreamIcon;
  title: string;
  subtitle?: string;
  value?: string;
  danger?: boolean;
  unavailable?: boolean;
  go?: () => void;
}

const groups = computed<{ key: string; title: string; rows: SettingsRow[] }[]>(
  () => [
    {
      key: "general",
      rows: [
        {
          go: () => {
            renaming.value = true;
          },
          icon: "pencil",
          key: "rename",
          subtitle: app.wallet.value?.name ?? "",
          title: t("blockstream.rename.title"),
        },
        {
          go: () => {
            denomination.value = true;
          },
          icon: "coins",
          key: "denomination",
          title: t("blockstream.settings.denomination"),
          value: `${format.unitLabel()} · ${format.currency.value}`,
        },
        {
          icon: "clock",
          key: "autoLogout",
          title: t("blockstream.settings.autoLogout"),
          unavailable: true,
          value: t("blockstream.settings.minutes", { count: 5 }),
        },
        {
          danger: true,
          go: () => app.logout(),
          icon: "signOut",
          key: "logout",
          title: t("blockstream.settings.logout"),
        },
      ],
      title: t("blockstream.settings.general"),
    },
    {
      key: "account",
      rows: [
        {
          icon: "lightning",
          key: "lightning",
          title: t("blockstream.settings.lightning"),
          unavailable: true,
        },
        {
          icon: "swap",
          key: "swaps",
          title: t("blockstream.settings.swaps"),
          unavailable: true,
        },
        {
          icon: "user",
          key: "amp",
          title: t("blockstream.settings.amp"),
          unavailable: true,
        },
        {
          icon: "shield",
          key: "twoFactor",
          title: t("blockstream.settings.twoFactor"),
          unavailable: true,
        },
        {
          icon: "key",
          key: "pgp",
          title: t("blockstream.settings.pgp"),
          unavailable: true,
        },
      ],
      title: t("blockstream.settings.account"),
    },
    {
      key: "wallet",
      rows: [
        {
          go: () => app.push({ name: "walletDetails" }),
          icon: "wallet",
          key: "details",
          subtitle: t("blockstream.details.subtitle"),
          title: t("blockstream.details.title"),
        },
        {
          icon: "info",
          key: "about",
          subtitle: t("blockstream.settings.aboutBody"),
          title: t("blockstream.settings.about"),
          value: t("blockstream.settings.version"),
        },
      ],
      title: t("blockstream.settings.wallet"),
    },
  ]
);
</script>
