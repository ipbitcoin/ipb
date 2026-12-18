<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.details.title')" />
    <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6">
      <dl class="grid gap-3">
        <div
          v-for="item in items"
          :key="item.key"
          class="rounded-lg border border-[#262626] bg-[#181818] px-4 py-3"
        >
          <dt class="text-[13px] text-white/60">{{ item.label }}</dt>
          <dd class="mt-1 flex items-start gap-2">
            <span
              class="min-w-0 flex-1 text-[14px]"
              :class="
                item.mono
                  ? 'font-mono text-[12px] leading-relaxed break-all'
                  : 'font-semibold'
              "
            >
              {{ item.value }}
            </span>
            <button
              v-if="item.copy"
              type="button"
              class="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-[#00BCFF] transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
              :aria-label="t('blockstream.details.copy', { what: item.label })"
              @click="app.copy(item.value)"
            >
              <BlockstreamIcon name="copy" class="size-4" />
            </button>
          </dd>
        </div>
      </dl>
      <BlockstreamHint>{{ t("blockstream.details.lesson") }}</BlockstreamHint>
    </div>
  </div>
</template>

<script setup lang="ts">
import { xpubOf } from "~/utils/wallet";

/** Wallet Details: the public key and descriptor that watch this wallet. */
const { t } = useI18n();
const app = useBlockstream();

const items = computed(() => {
  const stored = app.wallet.value;
  const account = app.runtime.value?.account.value;
  if (!stored) {
    return [];
  }
  const xpub = account ? xpubOf(account) : "";
  const descriptor = xpub
    ? `wpkh([${stored.fingerprint}/84h/0h/0h]${xpub}/<0;1>/*)`
    : "";
  return [
    {
      copy: false,
      key: "name",
      label: t("blockstream.details.name"),
      mono: false,
      value: stored.name,
    },
    {
      copy: false,
      key: "type",
      label: t("blockstream.details.type"),
      mono: false,
      value: t("blockstream.details.singlesig"),
    },
    {
      copy: true,
      key: "fingerprint",
      label: t("blockstream.details.fingerprint"),
      mono: true,
      value: stored.fingerprint,
    },
    {
      copy: true,
      key: "zpub",
      label: t("blockstream.details.zpub"),
      mono: true,
      value: stored.xpub,
    },
    {
      copy: true,
      key: "descriptor",
      label: t("blockstream.details.descriptor"),
      mono: true,
      value: descriptor,
    },
    {
      copy: false,
      key: "path",
      label: t("blockstream.details.path"),
      mono: true,
      value: "m/84'/0'/0'",
    },
  ];
});
</script>
