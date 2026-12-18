<template>
  <div class="flex h-full flex-col">
    <template v-if="step !== 'working'">
      <BlockstreamHeader
        :title="step === 'set' ? setTitle : verifyTitle"
        quiet
        :on-back="step === 'verify' ? restart : undefined"
      />
      <div
        class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 pb-6"
      >
        <p class="mt-2 text-center text-[26px] font-bold" aria-hidden="true">
          {{ step === "set" ? setTitle : verifyTitle }}
        </p>
        <p
          class="mt-2 max-w-[20rem] text-center text-[14px] leading-relaxed text-white/60"
        >
          {{ t("blockstream.pin.lead") }}
        </p>
        <BlockstreamPinPad
          :key="step"
          v-model="pin"
          class="mt-8 w-full"
          :label="step === 'set' ? setTitle : verifyTitle"
          :error="error"
          @complete="onComplete"
        />
        <BlockstreamHint v-if="purpose !== 'change'" class="mt-6 w-full">
          {{ t("blockstream.pin.lesson") }}
        </BlockstreamHint>
      </div>
    </template>
    <div
      v-else
      class="flex flex-1 flex-col items-center justify-center gap-6 px-8 text-center"
      role="status"
    >
      <h1 tabindex="-1" class="sr-only">{{ workingText }}</h1>
      <div class="relative grid size-28 place-items-center" aria-hidden="true">
        <span
          class="absolute inset-0 animate-ping rounded-full bg-[#00BCFF]/15 motion-reduce:animate-none"
        />
        <BlockstreamSpinner class="size-16 text-[#00BCFF]" />
      </div>
      <p class="text-[20px] font-bold">{{ workingText }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Setting the app PIN, twice: for a new wallet, a restored one, or to
 * change it. The PIN seals the seed on this device.
 */
const props = defineProps<{
  purpose: "create" | "restore" | "change";
  mnemonic: string;
}>();
const { t } = useI18n();
const app = useBlockstream();
const store = usePlaygroundStore();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");

const step = ref<"set" | "verify" | "working">("set");
const pin = ref("");
const first = ref("");
const error = ref("");

const setTitle = computed(() =>
  desktop.value ? t("blockstream.pin.setDesktop") : t("blockstream.pin.set")
);
const verifyTitle = computed(() =>
  desktop.value
    ? t("blockstream.pin.verifyDesktop")
    : t("blockstream.pin.verify")
);
const workingText = computed(() => {
  if (props.purpose === "restore") {
    return t("blockstream.pin.restoring");
  }
  return props.purpose === "create"
    ? t("blockstream.pin.creating")
    : t("blockstream.pin.saving");
});

function restart() {
  step.value = "set";
  first.value = "";
  pin.value = "";
}

/** "My Wallet", then "My Wallet 2" and on, as the real app names them. */
function nextName(): string {
  const names = new Set(
    store.value.blockstream.wallets.map((entry) => entry.name)
  );
  let count = 1;
  const nameFor = (value: number) =>
    value === 1
      ? t("blockstream.wallets.defaultName")
      : `${t("blockstream.wallets.defaultName")} ${value}`;
  while (names.has(nameFor(count))) {
    count += 1;
  }
  return nameFor(count);
}

async function onComplete(value: string) {
  if (step.value === "set") {
    first.value = value;
    error.value = "";
    pin.value = "";
    step.value = "verify";
    return;
  }
  if (value !== first.value) {
    restart();
    error.value = t("blockstream.pin.mismatch");
    return;
  }
  step.value = "working";
  if (props.purpose === "change") {
    const changed = await app.changePin(value);
    app.pop();
    app.toast(changed ? "blockstream.pin.changed" : "errors.unknown");
    return;
  }
  await app.createWallet({
    backedUp: props.purpose === "restore",
    mnemonic: props.mnemonic,
    name: nextName(),
    pin: value,
  });
  if (props.purpose === "create") {
    app.welcome.value = true;
  } else {
    app.toast("blockstream.restore.done");
  }
}
</script>
