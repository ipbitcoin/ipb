<template>
  <div class="flex min-h-full flex-col px-[25px] pt-[20px] pb-[25px]">
    <h2 class="sp-legend pb-2">Receive</h2>
    <div class="flex gap-6">
      <div class="min-w-0 flex-1 [--sp-label-width:120px]">
        <div class="sp-field">
          <span class="sp-label">Address:</span>
          <span
            class="sp-mono min-w-0 truncate text-[15px] select-all"
            data-testid="sparrow-receive-address"
            >{{ address }}</span
          >
          <SparrowCopyButton :text="address" label="Copy address" />
        </div>
        <div class="sp-field">
          <label for="sp-receive-label" class="sp-label">Label:</label>
          <input
            id="sp-receive-label"
            v-model="label"
            class="sp-input w-full max-w-[360px]"
            maxlength="80"
            autocomplete="off"
            :disabled="!address"
            @change="saveLabel"
            @keydown.enter="saveLabel"
          />
        </div>
        <div class="sp-field">
          <span class="sp-label">Derivation:</span>
          <span class="sp-mono">{{ derivation }}</span>
        </div>
        <div class="sp-field">
          <span class="sp-label">Last Used:</span>
          <span class="flex items-center gap-1.5">
            <SparrowIcon
              v-if="lastUsed"
              name="warning"
              class="text-[12px] text-[#e7a400]"
            />
            {{ lastUsed ? date(lastUsed) : "Never" }}
          </span>
          <SparrowHelp
            v-if="lastUsed"
            text="This address has been used before. Reusing addresses harms your privacy: get the next address instead."
          />
        </div>
      </div>
      <!-- An SVG that uqr draws from the address: no user markup. A click
           shows it larger, as Sparrow does. -->
      <button
        type="button"
        class="size-[190px] shrink-0 cursor-zoom-in bg-white p-5 shadow-[0_1px_5px_rgb(0_0_0/0.3)] focus-visible:outline-2 focus-visible:outline-(--sp-focus) [&>svg]:size-full"
        :aria-label="`QR code for ${address}. Show larger`"
        :disabled="!address"
        @click="enlarge"
        v-html="qr"
      />
    </div>

    <h2 class="sp-legend pt-4 pb-2">Required ScriptPubKey</h2>
    <div class="[--sp-label-width:120px]">
      <div class="sp-field">
        <span class="sp-label">Script:</span>
        <span class="sp-mono min-w-0 truncate">
          <template v-for="(part, index) in script" :key="index">
            <span :class="index === 0 ? 'sp-c6' : 'sp-c4'">{{ part }}</span
            >{{ " " }}
          </template>
        </span>
      </div>
    </div>

    <h2 class="sp-legend pt-4 pb-2">Output Descriptor</h2>
    <div class="[--sp-label-width:120px]">
      <div class="sp-field">
        <span class="sp-label">Descriptor:</span>
        <span class="sp-mono min-w-0 truncate" :title="descriptor">{{
          descriptor
        }}</span>
        <SparrowCopyButton :text="descriptor" label="Copy descriptor" />
      </div>
    </div>

    <span class="flex-1" />
    <div class="flex items-center justify-end gap-2.5 pt-6">
      <!-- A connected Jade shows the address for the user to compare; an
           airgapped one checks it by scanning the QR code instead. -->
      <button
        v-if="device?.connection === 'usb'"
        type="button"
        class="sp-btn"
        :disabled="!address || displaying"
        @click="displayAddress"
      >
        <SparrowIcon name="usb" class="text-[11px]" />
        Display Address
      </button>
      <button
        v-else-if="!device"
        type="button"
        class="sp-btn"
        aria-disabled="true"
        :aria-description="t('sparrow.unavailable')"
        :title="t('sparrow.unavailable')"
      >
        <SparrowIcon name="usb" class="text-[11px]" />
        Display Address
      </button>
      <button
        type="button"
        class="sp-btn sp-btn-default"
        :disabled="!canAdvance"
        @click="next"
      >
        Get Next Address
        <SparrowIcon name="next" class="text-[11px]" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { GAP_LIMIT } from "@ipb/playground-backend/shared/policy";
import { renderSVG } from "uqr";

import type { SparrowRuntime } from "~/composables/useSparrowWallets";
import {
  addressDescriptor,
  DERIVATION,
  scriptOf,
  withLabel,
} from "~/utils/sparrow";

const props = defineProps<{ wallet: SparrowRuntime }>();
const { t } = useI18n();
const sparrow = useSparrow();
const { date } = useSparrowFormat();

const receive = computed(() =>
  props.wallet.derived.value.filter((entry) => entry.chain === 0)
);

/** The first unused address, or a later one after "Get Next Address". */
const index = computed(() => {
  const first = receive.value.findIndex(
    (entry) => !props.wallet.usedAddresses.value.has(entry.address)
  );
  const picked = sparrow.receiveIndex.value[props.wallet.id] ?? -1;
  return Math.max(first, picked, 0);
});

const address = computed(() => receive.value[index.value]?.address ?? "");
const derivation = computed(() => `${DERIVATION}/0/${index.value}`);
const script = computed(() => (address.value ? scriptOf(address.value) : []));

const descriptor = computed(() => {
  const keystore = props.wallet.stored.value?.keystore;
  const account = props.wallet.account.value;
  return keystore && account
    ? addressDescriptor(keystore, account, 0, index.value)
    : "";
});

const qr = computed(() =>
  address.value
    ? renderSVG(address.value, { border: 0, ecc: "M", blackColor: "#000" })
    : ""
);

// The address QR is in view of the playground's cameras, so an airgapped
// Jade can check it.
useShownQr(() =>
  address.value
    ? { app: "sparrow", label: "Address", parts: [address.value] }
    : null
);

const device = computed(() => props.wallet.stored.value?.keystore.device);
const jade = useJade();
const displaying = ref(false);

/**
 * With the matching Jade plugged in and unlocked, the address goes
 * straight to it; otherwise Sparrow's device dialog finds it first.
 */
async function displayAddress() {
  const fingerprint = props.wallet.stored.value?.keystore.fingerprint;
  const at = index.value;
  if (
    jade.pluggedInto("sparrow") &&
    jade.session.value?.fingerprint === fingerprint
  ) {
    displaying.value = true;
    const reply = await jade.host.showAddress("sparrow", 0, at);
    displaying.value = false;
    if (reply.ok || reply.error === "disconnected") {
      return;
    }
  }
  await sparrow.dialogs.device.open({
    chain: 0,
    index: at,
    kind: "address",
    walletId: props.wallet.id,
  });
}

function enlarge() {
  sparrow.dialogs.qr.open({ text: address.value, title: "Address" });
}

/** When the address last saw a transaction, if ever. */
const lastUsed = computed(() => {
  let latest = 0;
  for (const tx of props.wallet.txs.value) {
    const touches =
      tx.raw.outputs.some((output) => output.address === address.value) ||
      tx.raw.inputs.some((input) => input.address === address.value);
    if (touches) {
      latest = Math.max(latest, tx.time);
    }
  }
  return latest;
});

const label = ref("");
watch(
  [address, () => props.wallet.stored.value?.labels],
  () => {
    label.value = props.wallet.stored.value?.labels[address.value] ?? "";
  },
  { immediate: true }
);

function saveLabel() {
  const stored = props.wallet.stored.value;
  if (!stored || !address.value) {
    return;
  }
  stored.labels = withLabel(stored.labels, address.value, label.value);
}

/** The wallet only watches GAP_LIMIT addresses past the last used one. */
const canAdvance = computed(
  () =>
    index.value + 1 < (props.wallet.stored.value?.receiveUsed ?? 0) + GAP_LIMIT
);

function next() {
  saveLabel();
  sparrow.receiveIndex.value = {
    ...sparrow.receiveIndex.value,
    [props.wallet.id]: index.value + 1,
  };
}
</script>
