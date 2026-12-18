<template>
  <div class="flex h-full flex-col" :class="light && 'bg-white text-[#0A0A0A]'">
    <BlockstreamHeader
      :title="t('blockstream.qr.pinUnlock')"
      :light="light"
      :on-back="relay.step === 'info' ? undefined : backStep"
    />
    <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6">
      <template v-if="relay.step === 'info'">
        <p
          class="text-[13px] font-bold tracking-widest text-[#00BCFF] uppercase"
        >
          {{ t("blockstream.qr.step", { step: 1, steps: 2 }) }}
        </p>
        <p class="text-[20px] leading-snug font-bold">
          {{ t("blockstream.qr.unlockTitle") }}
        </p>
        <ol
          class="list-decimal space-y-1.5 pl-5 text-[14px] leading-relaxed text-white/75"
        >
          <li>{{ t("blockstream.qr.unlock1") }}</li>
          <li>{{ t("blockstream.qr.unlock2") }}</li>
          <li>{{ t("blockstream.qr.unlock3") }}</li>
        </ol>
        <BlockstreamHint>{{
          t("blockstream.qr.unlockLesson")
        }}</BlockstreamHint>
        <div class="mt-auto pt-2">
          <BlockstreamButton
            block
            icon="scan"
            @click="jade.relay.value.step = 'scan'"
          >
            {{ t("blockstream.qr.scanJade") }}
          </BlockstreamButton>
        </div>
      </template>

      <template v-else-if="relay.step === 'scan'">
        <p class="text-[14px] leading-relaxed text-white/70">
          {{ t("blockstream.qr.scanRequest") }}
        </p>
        <BlockstreamScanner @read="onRead" />
        <p
          v-if="error"
          class="text-[14px] font-semibold text-[#FF6467]"
          role="alert"
        >
          {{ error }}
        </p>
      </template>

      <template v-else>
        <p
          class="text-[13px] font-bold tracking-widest uppercase"
          :class="light ? 'text-[#0A0A0A]/60' : 'text-[#00BCFF]'"
        >
          {{ t("blockstream.qr.step", { step: 2, steps: 2 }) }}
        </p>
        <p class="text-[20px] leading-snug font-bold">
          {{ t("blockstream.qr.replyTitle") }}
        </p>
        <BlockstreamQr
          :parts="relay.parts"
          :label="t('blockstream.qr.pinLabel')"
          class="mx-auto w-full max-w-[300px]"
        />
        <p
          class="text-[14px] leading-relaxed"
          :class="light ? 'text-[#0A0A0A]/70' : 'text-white/70'"
        >
          {{ t("blockstream.qr.replyBody") }}
        </p>
        <div class="mt-auto flex flex-col gap-2 pt-2">
          <BlockstreamButton
            block
            :variant="light ? 'dark' : 'primary'"
            @click="done"
            >{{ t("blockstream.common.next") }}</BlockstreamButton
          >
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * QR PIN Unlock: Jade's PIN request travels to the app by QR, the PIN
 * server's answer goes back the same way. Then the key import, or the
 * transaction to sign.
 */
const props = defineProps<{ after: "import" | "sign" }>();
const { t } = useI18n();
const app = useBlockstream();
const jade = useBlockstreamJade();
const relay = computed(() => jade.relay.value);
const layout = useBlockstreamLayout();
/**
 * The phone app turns the screen white for a QR code, as Android does;
 * the desktop app keeps its dark page, with the code on a white card.
 */
const light = computed(
  () => layout.value === "mobile" && relay.value.step === "reply"
);
const statusLight = useBlockstreamStatusLight();
watchEffect(() => {
  statusLight.value = light.value;
});
onBeforeUnmount(() => {
  statusLight.value = false;
});
const error = ref("");

function onRead(parts: string[]) {
  const outcome = jade.takePinRequest(parts);
  if (outcome === "ok") {
    error.value = "";
    return;
  }
  error.value =
    outcome === "wrong"
      ? t("blockstream.qr.notRequest")
      : t("blockstream.qr.otherRequest");
}

function backStep() {
  error.value = "";
  jade.relay.value.step = relay.value.step === "reply" ? "scan" : "info";
}

function done() {
  app.replace(
    props.after === "import" ? { name: "importPubkey" } : { name: "qrSign" }
  );
}
</script>
