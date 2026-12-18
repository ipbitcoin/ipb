<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.setup.title')">
      <template #right>
        <button
          type="button"
          class="grid size-10 cursor-pointer place-items-center rounded-full text-white/85 opacity-40 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
          :aria-label="t('blockstream.setup.watchOnly')"
          aria-disabled="true"
          :aria-description="t('blockstream.unavailable')"
          :title="`${t('blockstream.setup.watchOnly')} · ${t('blockstream.unavailable')}`"
          @click="toast('blockstream.unavailable')"
        >
          <BlockstreamIcon name="eye" class="size-6" />
        </button>
      </template>
    </BlockstreamHeader>
    <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pb-6">
      <div
        class="flex flex-1 flex-col items-center justify-center py-8 text-center"
      >
        <div
          class="relative grid size-40 place-items-center"
          aria-hidden="true"
        >
          <span
            class="absolute bottom-4 h-10 w-36 rounded-[50%] border border-[#00BCFF]/60 bg-[#00BCFF]/10 shadow-[0_0_40px_8px_rgb(0_188_255/0.25)]"
          />
          <span
            class="absolute bottom-9 h-24 w-14 bg-linear-to-t from-[#00BCFF]/35 to-transparent"
          />
          <BlockstreamCoinIcon asset="bitcoin" class="relative mb-8 size-16" />
        </div>
        <p class="mt-4 max-w-[18rem] text-[16px] leading-snug text-white/70">
          {{ t("blockstream.setup.lead") }}
        </p>
      </div>
      <div class="flex flex-col gap-3">
        <BlockstreamButton block @click="create">
          {{
            desktop
              ? t("blockstream.setup.createDesktop")
              : t("blockstream.setup.create")
          }}
        </BlockstreamButton>
        <BlockstreamButton
          :variant="desktop ? 'outline' : 'link'"
          block
          @click="push({ name: 'restore' })"
        >
          {{
            desktop
              ? t("blockstream.setup.restoreDesktop")
              : t("blockstream.setup.restore")
          }}
        </BlockstreamButton>
        <p
          v-if="!desktop"
          class="text-center text-[12px] leading-relaxed text-white/50"
        >
          {{ t("blockstream.setup.noBiometrics") }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { newMnemonic } from "~/utils/wallet";

/** Setup New Wallet: a new mobile wallet, or one restored from its phrase. */
const { t } = useI18n();
const { push, toast } = useBlockstream();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");

/** The 12 words are made now, silently: backing them up comes later. */
function create() {
  push({ mnemonic: newMnemonic(), name: "pin", purpose: "create" });
}
</script>
