<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader
      :title="title"
      :on-back="phase === 'search' ? undefined : cancel"
    />
    <div class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6">
      <template v-if="phase === 'search'">
        <ol class="flex flex-col gap-3">
          <li v-for="(step, index) in steps" :key="step" class="flex gap-3">
            <span
              class="grid size-7 shrink-0 place-items-center rounded-full bg-[#062F4A] text-[13px] font-bold text-[#00BCFF]"
            >
              {{ index + 1 }}
            </span>
            <p class="pt-0.5 text-[14px] leading-relaxed text-white/80">
              {{ step }}
            </p>
          </li>
        </ol>

        <section :aria-labelledby="`${id}-found`" class="flex flex-col gap-2">
          <h2
            :id="`${id}-found`"
            class="flex items-center gap-2 text-[13px] font-semibold tracking-wide text-white/55 uppercase"
          >
            {{ t("blockstream.jade.devices") }}
          </h2>
          <ul v-if="found.length > 0" class="flex flex-col gap-2">
            <li v-for="entry in found" :key="entry.transport">
              <button
                type="button"
                class="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3.5 text-left transition-colors duration-100 hover:bg-[#2F2F2F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FD1FF]"
                @click="jade.connectNew(entry.transport)"
              >
                <BlockstreamIcon
                  name="device"
                  class="size-6 shrink-0 text-white/85"
                />
                <span class="min-w-0 flex-1">
                  <span class="block text-[15px] font-semibold"
                    >Jade {{ entry.serial }}</span
                  >
                  <span class="block text-[13px] text-white/60">
                    {{
                      entry.transport === "usb"
                        ? t("blockstream.jade.viaUsb")
                        : t("blockstream.jade.viaBluetooth")
                    }}
                  </span>
                </span>
                <BlockstreamIcon
                  :name="entry.transport === 'usb' ? 'usb' : 'bluetooth'"
                  class="size-5 shrink-0 text-[#00BCFF]"
                />
              </button>
            </li>
          </ul>
          <p
            v-else
            class="flex items-center gap-3 rounded-lg border border-dashed border-[#404040] px-4 py-4 text-[14px] text-white/65"
            role="status"
          >
            <BlockstreamSpinner class="size-5 text-[#00BCFF]" />
            {{ t("blockstream.jade.looking") }}
          </p>
        </section>

        <BlockstreamHint>{{
          desktop
            ? t("blockstream.jade.searchLessonDesktop")
            : t("blockstream.jade.searchLesson")
        }}</BlockstreamHint>

        <div class="mt-auto flex flex-col gap-2 pt-2">
          <BlockstreamButton
            block
            variant="outline"
            icon="qr"
            @click="qrMode = true"
          >
            {{ t("blockstream.jade.viaQrButton") }}
          </BlockstreamButton>
          <BlockstreamButton block variant="link" unavailable>{{
            t("blockstream.jade.troubleshoot")
          }}</BlockstreamButton>
        </div>
      </template>

      <template v-else-if="phase === 'code'">
        <div
          class="flex flex-1 flex-col items-center justify-center gap-5 text-center"
        >
          <BlockstreamIcon name="bluetooth" class="size-10 text-[#00BCFF]" />
          <p class="max-w-[20rem] text-[15px] leading-relaxed text-white/75">
            {{ t("blockstream.device.pairBody") }}
          </p>
          <p
            class="font-mono text-[40px] font-bold tracking-[0.2em]"
            :aria-label="connecting.code.split('').join(' ')"
          >
            {{ `${connecting.code.slice(0, 3)} ${connecting.code.slice(3)}` }}
          </p>
          <p
            v-if="!desktop || matched"
            class="flex items-center gap-2 text-[13px] text-white/60"
            role="status"
          >
            <BlockstreamSpinner class="size-4" />{{
              t("blockstream.device.waiting")
            }}
          </p>
        </div>
        <div class="flex flex-col gap-2">
          <BlockstreamButton
            v-if="desktop && !matched"
            block
            @click="matched = true"
          >
            {{ t("blockstream.jade.codeMatches") }}
          </BlockstreamButton>
          <BlockstreamButton block variant="link" @click="cancel">{{
            t("blockstream.common.cancel")
          }}</BlockstreamButton>
        </div>
      </template>

      <template v-else-if="phase === 'unlock'">
        <div
          class="flex flex-1 flex-col items-center justify-center gap-5 text-center"
        >
          <BlockstreamJadeArt class="h-40 w-auto" />
          <p class="text-[22px] font-bold">
            {{ t("blockstream.jade.unlockTitle") }}
          </p>
          <p class="max-w-[20rem] text-[14px] leading-relaxed text-white/65">
            {{ t("blockstream.device.unlockBody") }}
          </p>
          <p
            class="flex items-center gap-2 text-[13px] text-white/60"
            role="status"
          >
            <BlockstreamSpinner class="size-4" />{{
              t("blockstream.device.waiting")
            }}
          </p>
        </div>
        <BlockstreamHint>{{
          t("blockstream.device.pinServer")
        }}</BlockstreamHint>
        <BlockstreamButton block variant="link" @click="cancel">{{
          t("blockstream.common.cancel")
        }}</BlockstreamButton>
      </template>

      <template v-else>
        <div
          class="flex flex-1 flex-col items-center justify-center gap-4 text-center"
          role="alert"
        >
          <BlockstreamIcon name="warning" class="size-10 text-[#FDC700]" />
          <p class="max-w-[20rem] text-[15px] leading-relaxed text-white/80">
            {{ t(`blockstream.problem.${connecting.problem ?? "unknown"}`) }}
          </p>
        </div>
        <BlockstreamButton block @click="cancel">{{
          t("blockstream.jade.retry")
        }}</BlockstreamButton>
      </template>
    </div>

    <BlockstreamSheet
      v-model:open="qrMode"
      :title="t('blockstream.qr.modeTitle')"
    >
      <p class="text-[14px] leading-relaxed text-white/70">
        {{ t("blockstream.qr.modeBody") }}
      </p>
      <div class="mt-4 flex flex-col gap-2">
        <BlockstreamRow
          icon="lock"
          :title="t('blockstream.qr.unlocked')"
          :subtitle="t('blockstream.qr.unlockedImport')"
          @click="toImport"
        />
        <BlockstreamRow
          icon="password"
          :title="t('blockstream.qr.pinUnlock')"
          :subtitle="t('blockstream.qr.pinUnlockBody')"
          @click="toUnlock"
        />
      </div>
    </BlockstreamSheet>
  </div>
</template>

<script setup lang="ts">
/**
 * Looking for Jade: the steps, the Jades found (Bluetooth, and USB on a
 * computer), the pairing code and the unlock; or Jade by QR.
 */
const { t } = useI18n();
const app = useBlockstream();
const jade = useBlockstreamJade();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");
const id = useId();
const qrMode = ref(false);

const connecting = computed(() => jade.connecting.value);
const phase = computed(() => connecting.value.phase);
const matched = computed({
  get: () => jade.connecting.value.matched,
  set: (value: boolean) => {
    jade.connecting.value.matched = value;
  },
});

/** A phone has no USB here: it finds Jade over Bluetooth only. */
const found = computed(() =>
  jade.found.value.filter(
    (entry) => desktop.value || entry.transport === "bluetooth"
  )
);

const steps = computed(() => [
  t("blockstream.jade.step1"),
  desktop.value
    ? t("blockstream.jade.step2Desktop")
    : t("blockstream.jade.step2"),
  t("blockstream.jade.step3"),
]);

const title = computed(() => {
  switch (phase.value) {
    case "code": {
      return t("blockstream.device.pairTitle");
    }
    case "unlock": {
      return t("blockstream.jade.unlockTitle");
    }
    case "problem": {
      return "Jade";
    }
    default: {
      return t("blockstream.jade.searchTitle");
    }
  }
});

function cancel() {
  jade.stopConnecting();
}

function toImport() {
  qrMode.value = false;
  app.push({ name: "importPubkey" });
}

function toUnlock() {
  qrMode.value = false;
  jade.startRelay();
  app.push({ name: "qrUnlock", after: "import" });
}
</script>
