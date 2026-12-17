<template>
  <component
    :is="as"
    class="relative flex h-[178px] w-full shrink-0 flex-col overflow-hidden rounded-xl bg-linear-to-r from-[#68bbe1] to-[#3b73d4] p-4 text-left text-white shadow-[0_8px_18px_-8px_rgb(59_115_212/0.55)]"
    :class="
      as === 'button'
        ? 'cursor-pointer transition-[scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bw-link motion-safe:active:scale-[0.98]'
        : ''
    "
    :type="as === 'button' ? 'button' : undefined"
  >
    <!-- BlueWallet's own bitcoin shape (MIT), at its size in the app. -->
    <img
      src="/bluewallet/btc-shape.png"
      alt=""
      draggable="false"
      class="pointer-events-none absolute right-0 bottom-0 h-[94px] w-[99px] select-none"
    />
    <span class="relative text-[17px] font-medium">{{ label }}</span>
    <span
      class="relative mt-2 truncate text-[30px] leading-tight font-bold tabular-nums"
    >
      {{ hidden ? "••••••" : balance }}
    </span>
    <span class="relative mt-auto text-[13px] text-white/90">
      {{ t("bw.wallets.latest") }}
    </span>
    <span class="relative text-[16px] font-bold">{{ latest }}</span>
  </component>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string;
    balance: string;
    latest: string;
    hidden?: boolean;
    as?: "button" | "div";
  }>(),
  { as: "button", hidden: false }
);

const { t } = useI18n();
</script>
