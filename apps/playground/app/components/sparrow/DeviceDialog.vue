<template>
  <SparrowDialog
    :title="task.kind === 'sign' ? 'Sign Transaction' : 'Display Address'"
    :width="500"
    :modal="false"
    @close="cancel"
  >
    <div class="min-h-[220px]">
      <div
        v-if="!listed"
        class="flex flex-col items-center justify-center gap-6 px-8 py-8 text-center"
      >
        <SparrowIcon
          :name="scanned ? 'error' : 'usb'"
          class="text-[50px] text-[#6b6b6b]"
        />
        <p class="text-[15px]" role="status">
          {{ scanHeading }}
        </p>
        <button
          type="button"
          class="sp-btn sp-btn-default h-[60px] min-w-[120px] text-[14px]"
          :disabled="scanning"
          @click="scan"
        >
          {{ scanButton }}
        </button>
        <template v-if="scanning">
          <p
            class="max-w-[26rem] text-[12px] leading-relaxed text-[#6b6b6b]"
            :lang="locale"
          >
            {{ t("sparrow.jadeCheck") }}
          </p>
          <button
            type="button"
            class="sp-btn"
            :lang="locale"
            @click="focusJade"
          >
            {{ t("sparrow.goToJade") }}
          </button>
        </template>
        <p
          v-else-if="!jade.pluggedInto('sparrow')"
          class="max-w-[26rem] text-[12px] leading-relaxed text-[#6b6b6b]"
          :lang="locale"
        >
          {{ t("sparrow.jadePlug") }}
        </p>
      </div>
      <template v-else>
        <p
          v-if="mismatch"
          class="px-5 pt-4 text-[13px] text-(--sp-red)"
          role="status"
        >
          {{ mismatch }}
        </p>
        <SparrowDeviceRow
          v-model:open="detailsOpen"
          image="/sparrow/walletmodel/jade.svg"
          title="Jade"
          :status="status"
          :error="Boolean(error)"
        >
          <template #actions>
            <button
              type="button"
              class="sp-btn sp-btn-default min-w-11"
              :disabled="busy || Boolean(mismatch)"
              @click="run"
            >
              {{ task.kind === "sign" ? "Sign" : "Display Address" }}
            </button>
          </template>
          <p v-if="error" class="text-(--sp-red)">{{ error }}</p>
        </SparrowDeviceRow>
        <div
          v-if="busy"
          class="flex items-center gap-3 px-5 pt-3 text-[12px] text-[#6b6b6b]"
          :lang="locale"
        >
          <p class="flex-1">
            {{
              jade.session.value
                ? t("sparrow.jadeConfirm")
                : t("sparrow.jadeCheck")
            }}
          </p>
          <button type="button" class="sp-btn shrink-0" @click="focusJade">
            {{ t("sparrow.goToJade") }}
          </button>
        </div>
      </template>
    </div>
    <template #buttons>
      <button v-if="listed" type="button" class="sp-btn mr-auto" @click="scan">
        Rescan
      </button>
      <button type="button" class="sp-btn min-w-18" @click="cancel">
        Cancel
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
import { base64 } from "@scure/base";

import { JADE_ERRORS } from "~/composables/useJade";
import type { DeviceTask } from "~/composables/useSparrow";

const props = defineProps<{ task: DeviceTask }>();
const { t, locale } = useI18n();
const store = usePlaygroundStore();
const { dialogs } = useSparrow();
const jade = useJade();
const { focusJade } = useShell();

const fingerprint = computed(
  () =>
    store.value.sparrow.wallets.find(
      (wallet) => wallet.id === props.task.walletId
    )?.keystore.fingerprint ?? ""
);

// Sparrow checks the background scan first: a plugged-in Jade is listed.
const listed = ref(jade.pluggedInto("sparrow"));
const scanned = ref(false);
const busy = ref(false);
const error = ref("");
const detailsOpen = ref(false);

/** Jade's fingerprint is known once it is unlocked. */
const mismatch = computed(() => {
  const found = jade.session.value?.fingerprint;
  return jade.pluggedInto("sparrow") && found && found !== fingerprint.value
    ? `Jade found, but its fingerprint ${found} does not match. Check this is the right device and the passphrase is correct.`
    : "";
});

const status = computed(() => {
  if (busy.value) {
    return props.task.kind === "sign"
      ? "Signing..."
      : "Check device for address";
  }
  if (error.value) {
    return props.task.kind === "sign"
      ? "Signing Error"
      : "Could not display address";
  }
  // As Sparrow shows Jade: its PIN is asked on the device when needed.
  return "Unlocked";
});

const scanning = ref(false);

const scanHeading = computed(() => {
  if (scanning.value) {
    return "Please check your device";
  }
  return scanned.value
    ? "No matching devices found"
    : "Connect Hardware Wallet";
});

const scanButton = computed(() => {
  if (scanning.value) {
    return "Scanning...";
  }
  return scanned.value ? "Scan Again..." : "Scan...";
});

/** Sparrow's scan reads the device's fingerprint: a locked Jade asks for its PIN. */
async function scan() {
  scanned.value = true;
  listed.value = false;
  error.value = "";
  if (!jade.pluggedInto("sparrow")) {
    return;
  }
  scanning.value = true;
  const reply = await jade.host.unlock("sparrow");
  scanning.value = false;
  if (reply.ok) {
    listed.value = true;
  } else if (reply.error !== JADE_ERRORS.disconnected) {
    listed.value = true;
    error.value = `Jade returned error: ${reply.error}`;
    detailsOpen.value = true;
  }
}

// Unplugging Jade takes it off the list.
watch(
  () => jade.pluggedInto("sparrow"),
  (plugged) => {
    if (!plugged) {
      listed.value = false;
    }
  }
);

/** Unlocks Jade, then asks for the task only if it holds this wallet. */
async function ask() {
  const unlocked = await jade.host.unlock("sparrow");
  if (!unlocked.ok) {
    return unlocked;
  }
  if (unlocked.value.fingerprint !== fingerprint.value) {
    return null;
  }
  const current = props.task;
  return current.kind === "sign"
    ? await jade.host.sign("sparrow", base64.decode(current.psbt))
    : await jade.host.showAddress("sparrow", current.chain, current.index);
}

async function run() {
  busy.value = true;
  error.value = "";
  const reply = await ask();
  busy.value = false;
  // Another wallet on the Jade: `mismatch` says so.
  if (!reply || !dialogs.device.current.value) {
    return;
  }
  if (reply.ok) {
    dialogs.device.close(
      reply.value === true ? "shown" : base64.encode(reply.value)
    );
    return;
  }
  if (reply.error === JADE_ERRORS.disconnected) {
    listed.value = false;
    return;
  }
  // The device may have opened with another seed.
  if (mismatch.value) {
    return;
  }
  error.value = `Jade returned error: ${reply.error}`;
  detailsOpen.value = true;
}

/** Drops Sparrow's request on the Jade, and no other app's. */
function release() {
  if (jade.pending.value?.host === "sparrow") {
    jade.refuse(JADE_ERRORS.disconnected);
  }
}

function cancel() {
  release();
  dialogs.device.close(null);
}

onBeforeUnmount(release);
</script>
