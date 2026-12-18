<template>
  <footer
    class="flex h-9 shrink-0 items-center gap-3 border-t border-[#c4c4c4] bg-linear-to-b from-[#f3f3f3] to-[#e4e4e4] pr-3 pl-3"
  >
    <p class="min-w-0 flex-1 truncate" role="status">{{ text }}</p>
    <!-- The server toggle: yellow means a public server. -->
    <button
      type="button"
      role="switch"
      :aria-checked="online"
      aria-label="Server connection"
      :title="online ? `Connected to ${server}` : 'Disconnected'"
      class="relative h-[18px] w-[34px] shrink-0 rounded-full border border-[#9e9e9e] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-(--sp-focus)"
      :class="
        online
          ? 'bg-linear-to-b from-[#fff07a] to-[#ffd700]'
          : 'bg-linear-to-b from-[#d8d8d8] to-[#efefef]'
      "
      @click="toggle"
    >
      <span
        class="absolute top-px size-[14px] rounded-full border border-[#8c8c8c] bg-linear-to-b from-white to-[#dcdcdc] transition-[left] duration-150 ease-out"
        :class="online ? 'left-[16px]' : 'left-px'"
        aria-hidden="true"
      />
    </button>
  </footer>
</template>

<script setup lang="ts">
const props = defineProps<{ message: string }>();
const { t } = useI18n();
const store = usePlaygroundStore();
const status = useChainStatus();
const server = computed(() => t("sparrow.server"));
const online = computed(() => store.value.sparrow.online);

const text = computed(() => {
  if (props.message) {
    return props.message;
  }
  if (!online.value) {
    return "Disconnected";
  }
  const height = status.value?.tipHeight;
  return height === undefined
    ? `Connecting to ${server.value}...`
    : `Connected to ${server.value} at height ${height}`;
});

function toggle() {
  store.value.sparrow.online = !store.value.sparrow.online;
}
</script>
