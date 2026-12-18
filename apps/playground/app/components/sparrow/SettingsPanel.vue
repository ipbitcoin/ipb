<template>
  <div class="flex min-h-full flex-col">
    <div class="flex-1 px-[25px] pt-[25px]">
      <h2 class="sp-legend pb-[15px]">Settings</h2>
      <div class="sp-field">
        <label for="sp-policy" class="sp-label">Policy Type:</label>
        <select
          id="sp-policy"
          class="sp-select w-[180px]"
          :disabled="!draft"
          :title="t('sparrow.singleSig')"
        >
          <option>Single Signature</option>
          <option disabled>Multi Signature</option>
        </select>
        <SparrowHelp
          text="Single signature wallets use a single keystore (hardware wallet or seed).
Multisignature wallets require multiple keystores, of which a certain number need to sign."
        />
      </div>
      <div class="sp-field">
        <label for="sp-script" class="sp-label">Script Type:</label>
        <select
          id="sp-script"
          class="sp-select w-[220px]"
          :disabled="!draft"
          :title="t('sparrow.segwitOnly')"
        >
          <option disabled>Legacy (P2PKH)</option>
          <option disabled>Nested Segwit (P2SH-P2WPKH)</option>
          <option selected>Native Segwit (P2WPKH)</option>
          <option disabled>Taproot (P2TR)</option>
        </select>
        <SparrowHelp
          text="Native Segwit is the type chosen for most new wallets.
Taproot is a newer type useful for specific needs.
Nested Segwit and Legacy are useful for recovering older wallets.
For existing wallets, be sure to choose the type that matches the wallet you are restoring."
        />
      </div>

      <h2 class="sp-legend pt-3 pb-1">Script Policy</h2>
      <div class="sp-field">
        <span class="sp-label">Descriptor:</span>
        <div
          class="sp-input sp-mono flex min-h-[27px] flex-1 items-center bg-none! select-text"
          aria-label="Descriptor"
        >
          <span class="text-[#0184bc]">wpkh</span>(<span
            class="text-[#986801]"
            >{{ label || "Keystore 1" }}</span
          >)
        </div>
        <button
          type="button"
          class="sp-btn px-2"
          aria-disabled="true"
          aria-label="Scan QR Code"
          :aria-description="t('sparrow.unavailable')"
          :title="t('sparrow.unavailable')"
        >
          <SparrowIcon name="camera" class="text-[12px]" />
        </button>
        <button
          type="button"
          class="sp-btn px-2"
          aria-label="Show QR Code"
          title="Show as QR code"
          :disabled="!descriptor"
          @click="
            dialogs.qr.open({ text: descriptor, title: 'Output Descriptor' })
          "
        >
          <SparrowIcon name="qrcode" class="text-[12px]" />
        </button>
        <button type="button" class="sp-btn" disabled>Edit...</button>
        <button
          type="button"
          class="sp-btn"
          :disabled="!descriptor"
          @click="showDescriptor"
        >
          Show...
        </button>
      </div>

      <h2 class="sp-legend pt-3 pb-2.5">Keystores</h2>
      <div
        class="mr-[5px] border border-[#a9a9a9] shadow-[inset_1px_1px_0_#fff]"
      >
        <!-- Where the keys come from, until one is picked. -->
        <div
          v-if="!keystore && !watching"
          class="flex justify-center bg-(--sp-bg) px-[25px] py-[50px]"
        >
          <div class="sp-segmented">
            <button
              type="button"
              class="sp-btn sp-btn-tall h-[130px] w-[200px] p-5"
              @click="chooseKeystore(walletId, 'usb')"
            >
              <SparrowIcon name="usb" class="text-[20px]" />
              Connected Hardware Wallet
            </button>
            <button
              type="button"
              class="sp-btn sp-btn-tall h-[130px] w-[200px] p-5"
              @click="chooseKeystore(walletId, 'airgapped')"
            >
              <SparrowIcon name="sd-card" class="text-[20px]" />
              Airgapped Hardware Wallet
            </button>
            <button
              type="button"
              class="sp-btn sp-btn-tall h-[130px] w-[200px] p-5"
              @click="chooseKeystore(walletId, 'software')"
            >
              <SparrowIcon name="laptop" class="text-[20px]" />
              New or Imported Software Wallet
            </button>
            <button
              type="button"
              class="sp-btn sp-btn-tall h-[130px] w-[200px] p-5"
              @click="watchOnly"
            >
              <SparrowIcon name="eye" class="text-[20px]" />
              Watch Only Wallet
            </button>
          </div>
        </div>

        <div v-else class="px-[25px] py-3 [--sp-label-width:140px]">
          <div class="sp-field">
            <span class="sp-label">Type:</span>
            <span class="flex items-center gap-1.5 pr-4">
              <img
                v-if="hasSeed"
                src="/sparrow/seed.svg"
                alt=""
                class="size-5"
              />
              <SparrowIcon v-else :name="typeIcon" class="text-[14px]" />
              {{ typeName }}
            </span>
            <button
              v-if="hasSeed && !draft"
              type="button"
              class="sp-btn"
              title="View mnemonic seed words"
              @click="viewSeed"
            >
              <SparrowIcon name="key" class="text-[12px]" />
              View Seed...
            </button>
            <span class="flex-1" />
            <button
              type="button"
              class="sp-btn"
              :disabled="!draft"
              :title="
                keystore?.device
                  ? 'Replace this keystore with another source'
                  : 'Import a keystore from an external source'
              "
              @click="restart"
            >
              <SparrowIcon name="undo" class="text-[12px]" />
              {{ keystore?.device ? "Replace..." : "Import..." }}
            </button>
          </div>
          <div class="sp-field">
            <label for="sp-ks-label" class="sp-label">Label:</label>
            <input
              id="sp-ks-label"
              v-model="label"
              class="sp-input w-[160px]"
              maxlength="24"
              autocomplete="off"
            />
          </div>
          <div class="sp-field">
            <label for="sp-ks-fingerprint" class="sp-label">
              Master fingerprint:
            </label>
            <input
              id="sp-ks-fingerprint"
              v-model="fingerprint"
              class="sp-input sp-mono w-[90px]"
              placeholder="00000000"
              maxlength="8"
              :readonly="!watching"
              :aria-invalid="watching && !fingerprintOk ? 'true' : undefined"
              autocomplete="off"
              spellcheck="false"
            />
            <SparrowHelp
              text="The master fingerprint uniquely identifies this keystore using the first 4 bytes of the master public key hash.
It is safe to use any valid value (00000000) for Watch Only Wallets."
            />
          </div>
          <div class="sp-field">
            <label for="sp-ks-derivation" class="sp-label">Derivation:</label>
            <input
              id="sp-ks-derivation"
              :value="DERIVATION"
              class="sp-input sp-mono w-[200px]"
              readonly
            />
            <SparrowHelp
              text="The derivation path to the xpub from the master private key."
            />
          </div>
          <div class="sp-field items-start">
            <label for="sp-ks-xpub" class="sp-label pt-1">{{
              watching ? "xpub / zpub:" : "zpub:"
            }}</label>
            <textarea
              id="sp-ks-xpub"
              v-model="xpub"
              class="sp-input sp-mono h-[52px] flex-1 break-all"
              :readonly="!watching"
              :aria-invalid="watching && xpub && !xpubOk ? 'true' : undefined"
              spellcheck="false"
              autocomplete="off"
            />
            <div class="flex flex-col gap-0.5 pl-[3px]">
              <button
                type="button"
                class="sp-btn w-[35px] px-0"
                aria-label="Show QR Code"
                title="Display as a QR code"
                :disabled="!xpubOk"
                @click="dialogs.qr.open({ text: xpub.trim(), title: 'zpub' })"
              >
                <SparrowIcon name="qrcode" class="text-[12px]" />
              </button>
            </div>
          </div>
          <p
            v-if="watching && draft"
            class="pb-2 pl-[145px] text-[12px] text-[#6b6b6b]"
            :lang="locale"
          >
            {{ t("sparrow.watchHint") }}
          </p>
        </div>
      </div>
    </div>

    <div class="flex items-center gap-5 px-[25px] py-[25px]">
      <button
        type="button"
        class="sp-btn"
        :disabled="Boolean(draft)"
        @click="exportWallet"
      >
        Export...
      </button>
      <button type="button" class="sp-btn" disabled>Add Account...</button>
      <span class="flex-1" />
      <button type="button" class="sp-btn" disabled>Advanced...</button>
      <button type="button" class="sp-btn" :disabled="!changed" @click="revert">
        Revert
      </button>
      <button
        type="button"
        class="sp-btn sp-btn-default min-w-18"
        :disabled="!canApply || applying"
        @click="apply"
      >
        Apply
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { SparrowWallet } from "~/composables/usePlaygroundStore";
import { sealSeed } from "~/utils/seal";
import { DERIVATION, walletDescriptor, watchAccount } from "~/utils/sparrow";
import type { SparrowGlyph } from "~/utils/sparrowGlyphs";
import { accountFromXpub } from "~/utils/wallet";

const props = defineProps<{ walletId: string }>();
const { t, locale } = useI18n();
const store = usePlaygroundStore();
const sparrow = useSparrow();
const { dialogs, drafts } = sparrow;
const { chooseKeystore, exportWallet, unlock } = useSparrowActions();

const draft = computed(
  () => drafts.value.find((entry) => entry.id === props.walletId) ?? null
);
const stored = computed(() =>
  store.value.sparrow.wallets.find((wallet) => wallet.id === props.walletId)
);
const keystore = computed(
  () => draft.value?.keystore ?? stored.value?.keystore ?? null
);
const watching = computed(() => draft.value?.source === "watch");
const hasSeed = computed(() => {
  const value = keystore.value;
  if (!value) {
    return false;
  }
  return value.seed !== null || ("sealed" in value && value.sealed !== null);
});

/** "Connected Wallet (Jade)", as Sparrow names a hardware keystore. */
const typeName = computed(() => {
  const device = keystore.value?.device;
  if (device) {
    return device.connection === "usb"
      ? "Connected Wallet (Jade)"
      : "Airgapped Wallet (Jade)";
  }
  return hasSeed.value ? "Software Wallet" : "Watch Only Wallet";
});
const typeIcon = computed<SparrowGlyph>(() => {
  const device = keystore.value?.device;
  if (device) {
    return device.connection === "usb" ? "usb" : "sd-card";
  }
  return "eye";
});

const label = ref("");
const fingerprint = ref("");
const xpub = ref("");

function revert() {
  label.value = keystore.value?.label ?? (watching.value ? "Keystore 1" : "");
  fingerprint.value = keystore.value?.fingerprint ?? "";
  xpub.value = keystore.value?.xpub ?? "";
}
watch(keystore, revert, { immediate: true });
watch(watching, revert);

const fingerprintOk = computed(() => /^[0-9a-f]{8}$/i.test(fingerprint.value));
const xpubOk = computed(() => accountFromXpub(xpub.value) !== null);

const changed = computed(() => {
  if (draft.value) {
    return false;
  }
  return label.value !== (keystore.value?.label ?? "");
});

const canApply = computed(() => {
  if (!label.value.trim()) {
    return false;
  }
  if (watching.value) {
    return fingerprintOk.value && xpubOk.value;
  }
  return draft.value ? keystore.value !== null : changed.value;
});

const descriptor = computed(() =>
  stored.value ? walletDescriptor(stored.value.keystore) : ""
);

async function showDescriptor() {
  await dialogs.text.open({
    editable: false,
    header: "Output Descriptor",
    text: descriptor.value,
    title: "Wallet Descriptor",
  });
}

function watchOnly() {
  const current = draft.value;
  if (current) {
    current.source = "watch";
    current.keystore = null;
  }
}

function restart() {
  const current = draft.value;
  if (current) {
    current.source = null;
    current.keystore = null;
  }
}

async function viewSeed() {
  const wallet = stored.value;
  if (!wallet) {
    return;
  }
  const seed = wallet.keystore.sealed
    ? await unlock(wallet.id, "sign")
    : wallet.keystore.seed;
  if (seed) {
    await dialogs.seed.open({ ...seed, wallet: wallet.name });
  }
}

async function saveDraft(current: NonNullable<typeof draft.value>) {
  // The draft may be closed while the password dialog is open.
  const stillOpen = () => drafts.value.some((entry) => entry.id === current.id);
  let seed = current.keystore?.seed ?? null;
  let sealed: Awaited<ReturnType<typeof sealSeed>> | null = null;
  let normalized = current.keystore?.xpub ?? "";
  let master = current.keystore?.fingerprint ?? "";
  if (watching.value) {
    const account = accountFromXpub(xpub.value);
    if (!account) {
      return;
    }
    normalized = account.publicExtendedKey;
    master = fingerprint.value.toLowerCase();
    seed = null;
  } else if (seed) {
    const password = await dialogs.password.open({
      mode: "new",
      wallet: current.name,
    });
    if (password === null || !stillOpen()) {
      return;
    }
    if (password) {
      sealed = await sealSeed(seed, password);
      seed = null;
    }
  }
  if (!stillOpen()) {
    return;
  }
  if (sealed) {
    sparrow.unlocked.value = [...sparrow.unlocked.value, current.id];
  }
  const saved: SparrowWallet = {
    changeUsed: 0,
    createdAt: Date.now(),
    frozen: [],
    id: current.id,
    keystore: {
      derivation: DERIVATION,
      device: watching.value ? null : (current.keystore?.device ?? null),
      fingerprint: master,
      label: label.value.trim(),
      sealed,
      seed,
      xpub: normalized,
    },
    labels: {},
    name: current.name,
    receiveUsed: 0,
  };
  if (!watchAccount(saved.keystore)) {
    return;
  }
  store.value.sparrow.wallets = [...store.value.sparrow.wallets, saved];
  store.value.sparrow.open = [...store.value.sparrow.open, current.id];
  drafts.value = drafts.value.filter((entry) => entry.id !== current.id);
  sparrow.showFunction(current.id, "transactions");
  sparrow.selected.value = current.id;
}

/** Set while Apply waits on the password and its encryption. */
const applying = ref(false);

async function apply() {
  const wallet = stored.value;
  if (wallet) {
    wallet.keystore.label = label.value.trim();
    return;
  }
  const current = draft.value;
  if (!current || applying.value) {
    return;
  }
  applying.value = true;
  try {
    await saveDraft(current);
  } finally {
    applying.value = false;
  }
}
</script>
