<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="target?.name ?? ''" />
    <div
      class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-6 pb-6"
    >
      <template v-if="!locked">
        <p class="mt-2 text-center text-[26px] font-bold">
          {{ t("blockstream.login.title") }}
        </p>
        <BlockstreamPinPad
          v-model="pin"
          class="mt-8 w-full"
          :label="t('blockstream.login.title')"
          :error="error"
          :busy="busy"
          @complete="submit"
        />
        <p
          v-if="busy"
          class="mt-4 flex items-center gap-2 text-[14px] text-white/60"
          role="status"
        >
          <BlockstreamSpinner class="size-4" />
          {{ t("blockstream.login.opening") }}
        </p>
      </template>
      <div
        v-else
        class="flex flex-1 flex-col items-center justify-center gap-4 text-center"
        role="alert"
      >
        <span class="grid size-16 place-items-center rounded-full bg-[#460809]">
          <BlockstreamIcon name="lock" class="size-8 text-[#FF6467]" />
        </span>
        <p class="text-[22px] font-bold">{{ t("blockstream.login.locked") }}</p>
        <p class="max-w-[20rem] text-[14px] leading-relaxed text-white/65">
          {{ t("blockstream.login.lockedBody") }}
        </p>
        <BlockstreamButton
          class="mt-2"
          block
          @click="app.push({ name: 'restore' })"
        >
          {{ t("blockstream.login.restore") }}
        </BlockstreamButton>
      </div>
      <BlockstreamHint v-if="!locked" class="mt-auto w-full">
        {{ t("blockstream.login.lesson") }}
      </BlockstreamHint>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Logging in to a mobile wallet with the app PIN. Three wrong PINs and
 * only the recovery phrase opens it again.
 */
const props = defineProps<{ walletId: string }>();
const { t } = useI18n();
const app = useBlockstream();

const target = computed(() => app.find(props.walletId));
const pin = ref("");
const error = ref("");
const busy = ref(false);
const locked = computed(
  () => !target.value?.sealed || (target.value?.attempts ?? 0) <= 0
);

async function submit(value: string) {
  busy.value = true;
  error.value = "";
  const outcome = await app.login(props.walletId, value);
  busy.value = false;
  pin.value = "";
  if (outcome === "wrong") {
    error.value = t(
      "blockstream.login.wrong",
      { count: target.value?.attempts ?? 0 },
      target.value?.attempts ?? 0
    );
  }
}
</script>
