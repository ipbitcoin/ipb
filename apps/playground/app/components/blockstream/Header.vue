<template>
  <header
    class="flex shrink-0 items-center gap-1"
    :class="[
      desktop ? 'h-16 px-4' : 'h-14 px-2',
      light ? 'text-[#0A0A0A]' : 'text-white',
    ]"
  >
    <div class="flex w-11 shrink-0 justify-start">
      <button
        v-if="showBack"
        type="button"
        class="grid size-10 cursor-pointer place-items-center rounded-full transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        :class="light ? 'hover:bg-black/6' : 'hover:bg-white/8'"
        :aria-label="t('blockstream.common.back')"
        @click="goBack"
      >
        <BlockstreamIcon
          :name="desktop ? 'arrowLeft' : 'chevronLeft'"
          class="size-6"
        />
      </button>
    </div>
    <div
      class="min-w-0 flex-1"
      :class="desktop && inDrawer ? 'text-left' : 'text-center'"
    >
      <h1
        tabindex="-1"
        class="truncate text-[17px] leading-tight font-bold outline-none"
        :class="quiet && 'sr-only'"
      >
        {{ title }}
      </h1>
      <p
        v-if="subtitle"
        class="truncate text-[12px]"
        :class="light ? 'text-black/55' : 'text-white/60'"
      >
        {{ subtitle }}
      </p>
    </div>
    <div class="flex min-w-11 shrink-0 items-center justify-end gap-1">
      <slot name="right" />
      <button
        v-if="inDrawer && desktop"
        type="button"
        class="grid size-10 cursor-pointer place-items-center rounded-full transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
        :class="light ? 'hover:bg-black/6' : 'hover:bg-white/8'"
        :aria-label="t('blockstream.common.close')"
        @click="closeDrawer"
      >
        <BlockstreamIcon name="close" class="size-5" />
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { DRAWER_ROUTES } from "~/composables/useBlockstream";

/**
 * A pushed screen's header: back, title and an action. In the desktop
 * drawer it also closes the drawer, and goes back only within it.
 */
const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    back?: boolean;
    light?: boolean;
    /** The title is for screen readers: the screen shows its own. */
    quiet?: boolean;
    /** Replaces going back a screen, for steps inside one screen. */
    onBack?: () => void;
  }>(),
  {
    back: true,
    light: false,
    onBack: undefined,
    quiet: false,
    subtitle: "",
  }
);
const { t } = useI18n();
const { stack, pop, closeDrawer } = useBlockstream();
const layout = useBlockstreamLayout();
const inDrawer = useBlockstreamInDrawer();
const desktop = computed(() => layout.value === "desktop");

/** Drawer screens stacked on the page; going back past the first closes it. */
const drawerDepth = computed(() => {
  let depth = 0;
  for (let index = stack.value.length - 1; index >= 0; index -= 1) {
    if (!DRAWER_ROUTES.has(stack.value[index]?.name ?? "wallets")) {
      break;
    }
    depth += 1;
  }
  return depth;
});

const showBack = computed(() => {
  if (!props.back) {
    return false;
  }
  if (props.onBack) {
    return true;
  }
  if (inDrawer && desktop.value) {
    return drawerDepth.value > 1;
  }
  return stack.value.length > 1;
});

function goBack() {
  if (props.onBack) {
    props.onBack();
    return;
  }
  pop();
}
</script>
