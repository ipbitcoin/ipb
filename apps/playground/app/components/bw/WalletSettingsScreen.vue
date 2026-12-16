<template>
  <div v-if="wallet && stored" class="flex h-full flex-col">
    <BwHeader :title="t('bw.walletSettings.title')" />
    <div class="min-h-0 flex-1 overflow-y-auto pb-8">
      <div class="px-5 pt-2">
        <label
          for="bw-wallet-label"
          class="text-[13px] font-semibold tracking-wide text-bw-gray uppercase"
          >{{ t("bw.add.name") }}</label
        >
        <input
          id="bw-wallet-label"
          :value="stored.label"
          maxlength="40"
          class="mt-2 h-11 w-full rounded-md border border-bw-border bg-bw-field px-3 text-[16px] outline-none focus:border-bw-link"
          @change="rename"
        />
        <dl class="mt-5 flex flex-col gap-4">
          <div>
            <dt
              class="text-[13px] font-semibold tracking-wide text-bw-gray uppercase"
            >
              {{ t("bw.add.type") }}
            </dt>
            <dd class="mt-1 text-[15px]">HD SegWit (BIP84 Bech32 Native)</dd>
          </div>
          <div>
            <dt
              class="text-[13px] font-semibold tracking-wide text-bw-gray uppercase"
            >
              {{ t("bw.walletSettings.path") }}
            </dt>
            <dd class="mt-1 font-mono text-[14px]">m/84'/0'/0'</dd>
          </div>
          <div>
            <dt
              class="text-[13px] font-semibold tracking-wide text-bw-gray uppercase"
            >
              {{ t("bw.walletSettings.connected") }}
            </dt>
            <dd class="mt-1 text-[15px]">{{ t("bw.settings.node") }}</dd>
          </div>
          <div>
            <dt
              class="text-[13px] font-semibold tracking-wide text-bw-gray uppercase"
            >
              {{ t("bw.wallets.transactions") }}
            </dt>
            <dd class="mt-1 text-[15px] tabular-nums">
              {{ wallet.txs.value.length }}
            </dd>
          </div>
        </dl>
      </div>

      <ul class="mt-6 border-y border-bw-border">
        <li
          v-for="row in rows"
          :key="row.label"
          class="border-b border-bw-border last:border-b-0"
        >
          <button
            type="button"
            class="flex w-full cursor-pointer items-center justify-between px-5 py-3.5 text-left text-[16px] hover:bg-bw-field focus-visible:bg-bw-field focus-visible:outline-none"
            @click="row.action"
          >
            {{ row.label }}<BwIcon name="chevron" class="size-4 text-bw-gray" />
          </button>
        </li>
      </ul>

      <div class="mt-8 px-5">
        <BwButton variant="danger" @click="deleteOpen = true">{{
          t("bw.walletSettings.delete")
        }}</BwButton>
      </div>
    </div>

    <BwSheet v-model:open="xpubOpen" :title="t('bw.walletSettings.xpub')">
      <div class="flex flex-col items-center">
        <!-- An SVG that uqr draws from the public key: no user markup. -->
        <div
          class="size-[200px] [&>svg]:size-full"
          role="img"
          :aria-label="t('bw.walletSettings.xpub')"
          v-html="xpubQr"
        />
        <p class="mt-4 font-mono text-[12px] leading-relaxed break-all">
          {{ xpub }}
        </p>
        <p class="mt-3 text-[13px] leading-snug text-bw-muted">
          {{ t("bw.walletSettings.xpubBody") }}
        </p>
      </div>
    </BwSheet>

    <BwSheet
      v-model:open="deleteOpen"
      :title="t('bw.walletSettings.deleteTitle')"
    >
      <p class="text-[15px] leading-relaxed text-bw-muted">
        {{ t("bw.walletSettings.deleteBody") }}
      </p>
      <div class="mt-5 flex flex-col gap-2.5">
        <BwButton variant="danger" @click="remove">{{
          t("bw.walletSettings.deleteConfirm")
        }}</BwButton>
        <BwButton @click="deleteOpen = false">{{
          t("bw.common.cancel")
        }}</BwButton>
      </div>
    </BwSheet>
  </div>
</template>

<script setup lang="ts">
import { renderSVG } from "uqr";

import { zpubOf } from "~/utils/wallet";

const props = defineProps<{ walletId: string }>();
const { t } = useI18n();
const store = usePlaygroundStore();
const { push, reset } = useBlueWallet();
const { wallet: walletById } = useWallets();

const wallet = computed(() => walletById(props.walletId));
const stored = computed(() =>
  store.value.wallets.find((entry) => entry.id === props.walletId)
);
const xpubOpen = ref(false);
const deleteOpen = ref(false);

const xpub = computed(() =>
  wallet.value?.account.value ? zpubOf(wallet.value.account.value) : ""
);
const xpubQr = computed(() =>
  xpub.value ? renderSVG(xpub.value, { border: 0, blackColor: "#0c2550" }) : ""
);

const rows = computed(() => [
  {
    action: () =>
      push({ fresh: false, name: "backup", walletId: props.walletId }),
    label: t("bw.walletSettings.backup"),
  },
  {
    action: () => {
      xpubOpen.value = true;
    },
    label: t("bw.walletSettings.xpub"),
  },
  {
    action: () => push({ name: "addresses", walletId: props.walletId }),
    label: t("bw.addresses.title"),
  },
  {
    action: () => push({ name: "coins", walletId: props.walletId }),
    label: t("bw.coins.title"),
  },
]);

function rename(event: Event) {
  if (stored.value && event.target instanceof HTMLInputElement) {
    stored.value.label = event.target.value.trim() || stored.value.label;
  }
}

function remove() {
  store.value.wallets = store.value.wallets.filter(
    (entry) => entry.id !== props.walletId
  );
  store.value.bluewallet.hidden = store.value.bluewallet.hidden.filter(
    (id) => id !== props.walletId
  );
  deleteOpen.value = false;
  reset();
}
</script>
