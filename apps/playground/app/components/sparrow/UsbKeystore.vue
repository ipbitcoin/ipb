<template>
  <div class="flex min-h-[460px] flex-col bg-(--sp-bg)">
    <!-- Before a scan, and when it finds nothing. -->
    <div
      v-if="state.kind !== 'found'"
      class="flex flex-1 flex-col items-center justify-center gap-[30px] px-8 py-10 text-center"
    >
      <SparrowIcon
        :name="
          state.kind === 'none' || state.kind === 'error' ? 'error' : 'usb'
        "
        class="text-[50px] text-[#6b6b6b]"
      />
      <div class="flex flex-col gap-2" role="status">
        <p class="text-[15px]">{{ heading }}</p>
        <p v-if="state.kind === 'error'" class="text-[13px] text-(--sp-red)">
          {{ state.message }}
        </p>
      </div>
      <button
        type="button"
        class="sp-btn sp-btn-default h-[60px] min-w-[120px] text-[14px]"
        :disabled="state.kind === 'scanning'"
        @click="scan"
      >
        {{ buttonText }}
      </button>
      <p
        v-if="hint"
        class="max-w-[26rem] text-[12px] leading-relaxed text-[#6b6b6b]"
        :lang="locale"
      >
        {{ hint }}
      </p>
      <button
        v-if="state.kind === 'scanning'"
        type="button"
        class="sp-btn"
        :lang="locale"
        @click="focusJade"
      >
        {{ t("sparrow.goToJade") }}
      </button>
    </div>

    <!-- The device found, ready to give its key. -->
    <div v-else class="flex-1 overflow-y-auto">
      <SparrowDeviceRow
        v-model:open="derivationOpen"
        image="/sparrow/walletmodel/jade.svg"
        title="Jade"
        :status="importing ? 'Importing...' : 'Unlocked'"
        link="Show derivation..."
      >
        <template #actions>
          <div class="sp-segmented">
            <button
              type="button"
              class="sp-btn sp-btn-default"
              :disabled="importing"
              @click="importKey"
            >
              Import Keystore
            </button>
            <DropdownMenuRoot>
              <DropdownMenuTrigger
                class="sp-btn sp-btn-default px-1.5"
                aria-label="Choose an account"
                :disabled="importing"
              >
                <svg viewBox="0 0 8 5" class="w-2" aria-hidden="true">
                  <path d="M0 0h8L4 5z" fill="currentColor" />
                </svg>
              </DropdownMenuTrigger>
              <DropdownMenuPortal disabled>
                <DropdownMenuContent class="sp-menu min-w-44!" align="end">
                  <DropdownMenuItem class="sp-menu-item" @select="importKey">
                    Default Account #0
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    v-for="account in 9"
                    :key="account"
                    class="sp-menu-item"
                    disabled
                    :title="t('sparrow.firstAccountOnly')"
                  >
                    Account #{{ account }}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenuPortal>
            </DropdownMenuRoot>
          </div>
        </template>
        <div class="flex items-center gap-2.5">
          <input
            class="sp-input sp-mono w-52"
            :value="DERIVATION"
            readonly
            aria-label="Derivation path"
            :title="t('sparrow.firstAccountOnly')"
          />
          <button
            type="button"
            class="sp-btn"
            aria-disabled="true"
            :aria-description="t('sparrow.firstAccountOnly')"
            :title="t('sparrow.firstAccountOnly')"
          >
            Import Custom Derivation
          </button>
        </div>
      </SparrowDeviceRow>
    </div>
  </div>
</template>

<script setup lang="ts">
import { JADE_ERRORS } from "~/composables/useJade";
import type { KeystoreResult } from "~/composables/useSparrow";
import { DERIVATION } from "~/utils/sparrow";

const emit = defineEmits<{ done: [result: KeystoreResult] }>();
const { t, locale } = useI18n();
const jade = useJade();
const { focusJade } = useShell();

type State =
  | { kind: "idle" }
  | { kind: "scanning" }
  | { kind: "none" }
  | { kind: "error"; message: string }
  | { kind: "found"; fingerprint: string; xpub: string };

const state = ref<State>({ kind: "idle" });
const importing = ref(false);
const derivationOpen = ref(false);

const heading = computed(() => {
  switch (state.value.kind) {
    case "scanning": {
      return "Please check your device";
    }
    case "none": {
      return "No hardware wallets found";
    }
    case "error": {
      return "There was error connecting to the wallet:";
    }
    default: {
      return "Connect Hardware Wallet";
    }
  }
});

const buttonText = computed(() => {
  if (state.value.kind === "scanning") {
    return "Scanning...";
  }
  return state.value.kind === "idle" ? "Scan..." : "Scan Again...";
});

/** The playground's word on what the real device would need. */
const hint = computed(() => {
  if (state.value.kind === "scanning") {
    return t("sparrow.jadeCheck");
  }
  if (state.value.kind === "none" || state.value.kind === "idle") {
    return jade.pluggedInto("sparrow") ? "" : t("sparrow.jadePlug");
  }
  return "";
});

// Jade unlocks during the scan: its PIN is typed on the device, and Sparrow
// passes the request on to the PIN server.
async function scan() {
  if (!jade.pluggedInto("sparrow")) {
    state.value = { kind: "none" };
    return;
  }
  state.value = { kind: "scanning" };
  const reply = await jade.host.unlock("sparrow");
  if (reply.ok) {
    state.value = { kind: "found", ...reply.value };
  } else if (reply.error === JADE_ERRORS.disconnected) {
    state.value = { kind: "none" };
  } else {
    state.value = {
      kind: "error",
      message: `Could not open device or get fingerprint: Jade returned error: ${reply.error}`,
    };
  }
}

async function importKey() {
  const found = state.value;
  if (found.kind !== "found") {
    return;
  }
  importing.value = true;
  // Jade hands over the key at once; Sparrow asks it again on import.
  const reply = await jade.host.unlock("sparrow");
  importing.value = false;
  if (!reply.ok) {
    state.value = {
      kind: "error",
      message: `Jade returned error: ${reply.error}`,
    };
    return;
  }
  emit("done", {
    device: { connection: "usb", model: "jade" },
    fingerprint: reply.value.fingerprint,
    kind: "device",
    xpub: reply.value.xpub,
  });
}

// Closed while Jade still waits for its PIN: Sparrow drops the request,
// so the device is free for the next app.
onBeforeUnmount(() => {
  if (jade.pending.value?.host === "sparrow") {
    jade.refuse(JADE_ERRORS.disconnected);
  }
});
</script>
