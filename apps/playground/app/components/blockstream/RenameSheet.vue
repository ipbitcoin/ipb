<template>
  <BlockstreamSheet v-model:open="open" :title="t('blockstream.rename.title')">
    <form class="flex flex-col gap-4" @submit.prevent="save">
      <label
        class="flex flex-col gap-2 text-[13px] font-semibold text-white/70"
      >
        {{ t("blockstream.rename.label") }}
        <input
          v-model="name"
          data-autofocus
          type="text"
          maxlength="40"
          autocomplete="off"
          class="h-12 rounded-lg border border-[#404040] bg-[#181818] px-4 text-[15px] font-medium text-white outline-none focus:border-[#00BCFF]"
          @focus="selectAll"
        />
      </label>
      <BlockstreamButton block :disabled="!name.trim()" @click="save">
        {{ t("blockstream.common.save") }}
      </BlockstreamButton>
    </form>
  </BlockstreamSheet>
</template>

<script setup lang="ts">
/** Renames a wallet. */
const props = defineProps<{ walletId: string }>();
const open = defineModel<boolean>("open", { required: true });
const { t } = useI18n();
const app = useBlockstream();
const name = ref("");

watch(
  open,
  (value) => {
    if (value) {
      name.value = app.find(props.walletId)?.name ?? "";
    }
  },
  { immediate: true }
);

function selectAll(event: FocusEvent) {
  if (event.target instanceof HTMLInputElement) {
    event.target.select();
  }
}

function save() {
  if (!name.value.trim()) {
    return;
  }
  app.renameWallet(props.walletId, name.value);
  open.value = false;
  app.toast("blockstream.rename.done");
}
</script>
