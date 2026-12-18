<template>
  <div class="min-h-[460px] overflow-y-auto bg-(--sp-bg)">
    <!-- Sparrow lists its airgapped devices by name; only Jade is in the
         playground. -->
    <SparrowDeviceRow
      v-for="device in DEVICES"
      :key="device.title"
      v-model:open="opened[device.title]"
      :image="`/sparrow/walletmodel/${device.image}.svg`"
      :title="device.title"
      :status="device.jade && error ? 'Import Error' : device.status"
      :error="device.jade && Boolean(error)"
      link="Details..."
      :disabled="!device.jade"
    >
      <template #actions>
        <div v-if="device.buttons === 'scan-file'" class="sp-segmented">
          <button
            type="button"
            class="sp-btn"
            v-bind="device.jade ? {} : unavailable"
            @click="device.jade && scan()"
          >
            <SparrowIcon name="camera" class="text-[12px]" />
            Scan...
          </button>
          <button type="button" class="sp-btn" v-bind="unavailable">
            Import File...
          </button>
        </div>
        <button v-else type="button" class="sp-btn" v-bind="unavailable">
          <SparrowIcon
            v-if="device.buttons === 'scan'"
            name="camera"
            class="text-[12px]"
          />
          {{ device.buttons === "scan" ? "Scan..." : "Import" }}
        </button>
      </template>
      <p v-if="device.jade && error" class="text-(--sp-red)">{{ error }}</p>
      <p v-else>{{ device.details }}</p>
    </SparrowDeviceRow>
  </div>
</template>

<script setup lang="ts">
import type { KeystoreResult } from "~/composables/useSparrow";
import { readScanned } from "~/utils/scan";
import { zpubOfKey } from "~/utils/wallet";

const emit = defineEmits<{ done: [result: KeystoreResult] }>();
const { t } = useI18n();
const { dialogs } = useSparrow();

const unavailable = computed(() => ({
  "aria-description": t("sparrow.unavailable"),
  "aria-disabled": true,
  title: t("sparrow.unavailable"),
}));

interface Device {
  title: string;
  image: string;
  status: string;
  buttons: "scan" | "scan-file" | "card";
  details: string;
  jade?: boolean;
}

const DEVICES: Device[] = [
  {
    buttons: "scan-file",
    details:
      "Import file or QR created by using Advanced/Tools > Export Wallet > Sparrow Wallet on your Coldcard. For older firmware use Advanced > MicroSD > Export Wallet > Generic JSON > 0.",
    image: "coldcard",
    status: "Key import",
    title: "Coldcard",
  },
  {
    buttons: "scan",
    details:
      "Import QR created on your ERA Wallet by opening your wallet and selecting Link > Sparrow from the wallet menu.",
    image: "era",
    status: "Key import",
    title: "ERA Wallet",
  },
  {
    buttons: "scan",
    details:
      "Select your seed and scan the QR code created by Authenticate > Derive Key > Other Key Derivations > Bitcoin > Master Key > Account Descriptor. Click the share icon at the bottom.",
    image: "seedtool",
    status: "Key import",
    title: "Gordian Seed Tool",
  },
  {
    buttons: "scan-file",
    details:
      "Import QR created on your Jade by selecting Options > Wallet > Export Xpub once you have loaded your seed, or the file written by Options > USB Storage > Export Xpub. Make sure to select Singlesig as the Wallet type in the Options menu there.",
    image: "jade",
    jade: true,
    status: "Key import",
    title: "Jade",
  },
  {
    buttons: "card",
    details:
      "Import the keystore from your Keycard by inserting or placing it on the card reader.",
    image: "keycard",
    status: "Place card on reader",
    title: "Keycard",
  },
  {
    buttons: "scan",
    details:
      "Import QR created on your Keycard Shell by selecting Connect software wallet > Bitcoin",
    image: "keycard",
    status: "Key import",
    title: "Keycard Shell",
  },
  {
    buttons: "scan-file",
    details:
      "Import file or QR created by using the My Keystone > ... > Export Wallet feature on your Keystone. Make sure to set the Watch-only Wallet to Sparrow in the Settings first.",
    image: "keystone",
    status: "Key import",
    title: "Keystone",
  },
  {
    buttons: "scan-file",
    details:
      "Import file or QR created on your Krux by selecting Extended Public Key from the main menu once you have loaded your mnemonic.",
    image: "krux",
    status: "Key import",
    title: "Krux",
  },
  {
    buttons: "scan-file",
    details:
      "Import file or QR created from Manage Account > Connect Wallet > Sparrow > Single-sig > QR Code/microSD on your Passport.",
    image: "passport",
    status: "Key import",
    title: "Passport",
  },
  {
    buttons: "card",
    details:
      "Import the keystore from your Satochip by inserting or placing it on the card reader.",
    image: "satochip",
    status: "Place card on reader",
    title: "Satochip",
  },
  {
    buttons: "card",
    details:
      "Import the keystore from your Satschip by placing it on the card reader.",
    image: "satschip",
    status: "Place card on reader",
    title: "Satschip",
  },
  {
    buttons: "scan",
    details:
      "Import QR created on your SeedSigner by selecting Export Xpub in the Seeds menu once you have entered your seed.",
    image: "seedsigner",
    status: "Key import",
    title: "SeedSigner",
  },
  {
    buttons: "scan-file",
    details:
      "Import file or QR created by using the Master Public Keys feature on your Specter DIY device. Note the default is P2WPKH for Single Signature, and P2WSH for Multi Signature.",
    image: "specter",
    status: "Key import",
    title: "Specter DIY",
  },
  {
    buttons: "card",
    details:
      "Import the keystore from your Tapsigner by placing it on the card reader.",
    image: "tapsigner",
    status: "Place card on reader",
    title: "Tapsigner",
  },
];

const opened = ref<Record<string, boolean>>({});
const error = ref("");

/** The account path Native Segwit needs: m/84'/0'/0'. */
const NATIVE_SEGWIT = [84, 0, 0].map((index) => index + 0x80_00_00_00);

async function scan() {
  const parts = await dialogs.scan.open(null);
  if (!parts) {
    return;
  }
  const scanned = readScanned(parts);
  if (scanned?.kind !== "account") {
    error.value = "The scanned QR code does not contain a wallet or key.";
    opened.value = { ...opened.value, Jade: true };
    return;
  }
  const { key } = scanned;
  if (
    key.path.length !== 3 ||
    key.path.some((index, at) => index !== NATIVE_SEGWIT[at])
  ) {
    error.value =
      "Script type Native Segwit (P2WPKH) is not supported in this QR. Check you are displaying the correct QR code.";
    opened.value = { ...opened.value, Jade: true };
    return;
  }
  error.value = "";
  emit("done", {
    device: { connection: "airgapped", model: "jade" },
    fingerprint: key.fingerprint,
    kind: "device",
    xpub: zpubOfKey(key),
  });
}
</script>
