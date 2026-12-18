<template>
  <ul class="grid grid-cols-4 gap-2">
    <li v-for="tile in tiles" :key="tile.key">
      <button
        type="button"
        class="flex h-[76px] w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-[#262626] bg-[#181818] text-[13px] font-semibold transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FD1FF]"
        :class="tile.unavailable ? 'opacity-40' : 'hover:bg-[#2F2F2F]'"
        :aria-disabled="tile.unavailable ? 'true' : undefined"
        :aria-description="
          tile.unavailable ? t('blockstream.unavailable') : undefined
        "
        :title="tile.unavailable ? t('blockstream.unavailable') : undefined"
        @click="tile.go()"
      >
        <BlockstreamIcon :name="tile.icon" class="size-6 text-[#00BCFF]" />
        {{ tile.label }}
      </button>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { BlockstreamIcon } from "~/utils/blockstream";

/** Buy, Send, Receive and Swap; the playground has no Buy or Swap. */
const { t } = useI18n();
const app = useBlockstream();
const send = useBlockstreamSend();

function unavailable() {
  app.toast("blockstream.unavailable");
}

const tiles = computed<
  {
    key: string;
    label: string;
    icon: BlockstreamIcon;
    unavailable: boolean;
    go: () => void;
  }[]
>(() => [
  {
    go: unavailable,
    icon: "cart",
    key: "buy",
    label: t("blockstream.home.buy"),
    unavailable: true,
  },
  {
    go: () => send.start(),
    icon: "send",
    key: "send",
    label: t("blockstream.home.send"),
    unavailable: false,
  },
  {
    go: () => app.push({ name: "receive" }),
    icon: "receive",
    key: "receive",
    label: t("blockstream.home.receive"),
    unavailable: false,
  },
  {
    go: unavailable,
    icon: "swap",
    key: "swap",
    label: t("blockstream.home.swap"),
    unavailable: true,
  },
]);
</script>
