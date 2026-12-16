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
    <!-- The bitcoin mark sitting in the corner, as on BlueWallet's cards. -->
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      class="absolute -right-3 -bottom-4 size-28 text-white/15"
      fill="currentColor"
    >
      <path
        d="M32 0a32 32 0 1 0 0 64 32 32 0 0 0 0-64zm14.2 27.4c-.4 3-2.1 4.4-4.4 5 3.1 1.6 4.6 4 3.1 8.3-1.9 5.4-6.3 5.9-12.2 4.8l-1.4 5.8-3.5-.9 1.4-5.7-2.8-.7-1.4 5.7-3.5-.9 1.4-5.8-7-1.8 1.7-4s2.6.7 2.6.6c1 .2 1.4-.4 1.6-.9l3.8-15.3c0-.6-.1-1.3-1.5-1.7.1 0-2.6-.6-2.6-.6l.9-3.7 7.1 1.8 1.4-5.6 3.5.9-1.3 5.5 2.8.7 1.4-5.5 3.5.9-1.4 5.6c4.4 1.5 7.6 3.8 6.8 8.2zM33.8 36.6c-1.1 4.4-8.5 2-10.9 1.4l1.9-7.8c2.4.6 10.1 1.8 9 6.4zm1.1-11.6c-1 4-7.2 2-9.2 1.5l1.8-7.1c2 .5 8.5 1.4 7.4 5.6z"
      />
    </svg>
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
