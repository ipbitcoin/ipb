<template>
  <button
    type="button"
    class="relative inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-[background-color,border-color,color,opacity,scale] duration-150 ease-out select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FD1FF] motion-safe:active:scale-[0.98] disabled:cursor-default disabled:opacity-40 motion-safe:disabled:active:scale-100"
    :class="[
      VARIANTS[variant],
      variant === 'link' ? 'rounded px-1 py-1 text-[14px]' : SIZES[size],
      block && 'w-full',
      unavailable && 'opacity-40',
    ]"
    :disabled="disabled || loading"
    :aria-disabled="unavailable ? 'true' : undefined"
    :aria-description="unavailable ? t('blockstream.unavailable') : undefined"
    :title="unavailable ? t('blockstream.unavailable') : undefined"
    :aria-busy="loading ? 'true' : undefined"
    @click="onClick"
  >
    <BlockstreamSpinner v-if="loading" class="size-5" />
    <BlockstreamIcon v-else-if="icon" :name="icon" class="size-5 shrink-0" />
    <slot />
  </button>
</template>

<script setup lang="ts">
import type { BlockstreamIcon } from "~/utils/blockstream";

/**
 * The app's buttons: primary cyan with near-black text, cyan or white
 * outlines, white, text links and red. `unavailable` marks a feature the
 * playground leaves out: it stays focusable and says why when pressed.
 */
const props = withDefaults(
  defineProps<{
    variant?:
      | "primary"
      | "outline"
      | "outlineWhite"
      | "white"
      | "link"
      | "danger"
      | "dark";
    size?: "big" | "medium" | "small";
    block?: boolean;
    icon?: BlockstreamIcon;
    loading?: boolean;
    disabled?: boolean;
    unavailable?: boolean;
  }>(),
  {
    block: false,
    disabled: false,
    icon: undefined,
    loading: false,
    size: "big",
    unavailable: false,
    variant: "primary",
  }
);
const emit = defineEmits<{ click: [] }>();
const { t } = useI18n();
const { toast } = useBlockstream();

const VARIANTS = {
  danger: "bg-[#CB1D36] text-white hover:bg-[#dd2a43]",
  dark: "bg-[#0A0A0A] text-white hover:bg-[#1f1f1f] border border-[#262626]",
  link: "text-[#00BCFF] underline underline-offset-4 hover:text-[#4FD1FF]",
  outline: "border border-[#00BCFF] text-[#00BCFF] hover:bg-[#00BCFF]/10",
  outlineWhite: "border border-white/80 text-white hover:bg-white/8",
  primary: "bg-[#00BCFF] text-[#0A0A0A] hover:bg-[#4FD1FF]",
  white: "bg-white text-[#0A0A0A] hover:bg-[#D4D4D4]",
} as const;

const SIZES = {
  big: "h-[52px] px-5 text-[15px]",
  medium: "h-11 px-4 text-[14px]",
  small: "h-8 px-3 text-[13px]",
} as const;

function onClick() {
  if (props.unavailable) {
    toast("blockstream.unavailable");
    return;
  }
  emit("click");
}
</script>
