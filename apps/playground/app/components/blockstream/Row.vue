<template>
  <button
    type="button"
    class="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3.5 text-left transition-colors duration-100 hover:bg-[#2F2F2F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FD1FF]"
    :class="unavailable && 'opacity-40 hover:bg-[#181818]'"
    :aria-disabled="unavailable ? 'true' : undefined"
    :aria-description="unavailable ? t('blockstream.unavailable') : undefined"
    :title="unavailable ? t('blockstream.unavailable') : undefined"
    @click="onClick"
  >
    <BlockstreamIcon
      v-if="icon"
      :name="icon"
      class="size-6 shrink-0"
      :class="danger ? 'text-[#FF6467]' : 'text-white/85'"
    />
    <span class="min-w-0 flex-1">
      <span
        class="flex items-center gap-2 text-[15px] font-semibold"
        :class="danger && 'text-[#FF6467]'"
      >
        {{ title }}
        <span
          v-if="tag"
          class="rounded-full bg-[#062F4A] px-2 py-px text-[11px] font-semibold text-[#00BCFF]"
          >{{ tag }}</span
        >
      </span>
      <span
        v-if="subtitle"
        class="mt-0.5 block text-[13px] leading-snug text-white/60"
        :class="mono && 'font-mono break-all'"
        >{{ subtitle }}</span
      >
    </span>
    <span
      v-if="value"
      class="shrink-0 text-[14px] font-semibold"
      :class="value === on ? 'text-[#00BCFF]' : 'text-white/60'"
      >{{ value }}</span
    >
    <BlockstreamIcon
      v-if="chevron"
      name="chevronRight"
      class="size-5 shrink-0 text-white/60"
    />
  </button>
</template>

<script setup lang="ts">
import type { BlockstreamIcon } from "~/utils/blockstream";

/** A settings row card: icon, title, subtitle, a value and a chevron. */
const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    icon?: BlockstreamIcon;
    value?: string;
    tag?: string;
    chevron?: boolean;
    danger?: boolean;
    mono?: boolean;
    unavailable?: boolean;
  }>(),
  {
    chevron: true,
    danger: false,
    icon: undefined,
    mono: false,
    subtitle: "",
    tag: "",
    unavailable: false,
    value: "",
  }
);
const emit = defineEmits<{ click: [] }>();
const { t } = useI18n();
const { toast } = useBlockstream();
const on = computed(() => t("blockstream.common.on"));

function onClick() {
  if (props.unavailable) {
    toast("blockstream.unavailable");
    return;
  }
  emit("click");
}
</script>
