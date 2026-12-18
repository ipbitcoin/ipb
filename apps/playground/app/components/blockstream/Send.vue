<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader :title="t('blockstream.send.title')" />
    <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6">
      <div
        class="flex items-center gap-3 rounded-lg border border-[#262626] bg-[#181818] px-4 py-3"
      >
        <BlockstreamCoinIcon asset="bitcoin" class="size-8 shrink-0" />
        <div class="min-w-0 flex-1">
          <p class="text-[15px] font-semibold">Bitcoin</p>
          <p class="truncate text-[13px] text-white/60">
            {{ app.wallet.value?.name }}
          </p>
        </div>
        <p class="shrink-0 text-[13px] text-white/60">
          {{ format.amount(send.available.value) }}
        </p>
      </div>

      <div>
        <label :for="fieldId" class="text-[13px] font-semibold text-white/70">
          {{ t("blockstream.send.recipient") }}
        </label>
        <div
          class="mt-2 flex items-start gap-1 rounded-lg border bg-[#181818] py-1 pr-1 pl-4 focus-within:border-[#00BCFF]"
          :class="
            send.recipientProblem.value
              ? 'border-[#FF6467]'
              : 'border-[#404040]'
          "
        >
          <textarea
            :id="fieldId"
            v-model="send.draft.value.to"
            rows="3"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            data-autofocus
            :placeholder="t('blockstream.send.placeholder')"
            :aria-invalid="send.recipientProblem.value ? 'true' : undefined"
            :aria-describedby="
              send.recipientProblem.value ? `${fieldId}-error` : undefined
            "
            class="min-w-0 flex-1 resize-none bg-transparent py-2 font-mono text-[14px] leading-relaxed text-white outline-none placeholder:font-brand placeholder:text-white/35"
            @blur="tidy"
          />
          <div class="flex flex-col">
            <button
              type="button"
              class="grid size-10 cursor-pointer place-items-center rounded-full text-[#00BCFF] transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
              :aria-label="t('blockstream.send.paste')"
              @click="paste"
            >
              <BlockstreamIcon name="clipboard" class="size-5" />
            </button>
            <button
              type="button"
              class="grid size-10 cursor-pointer place-items-center rounded-full text-[#00BCFF] transition-colors duration-100 hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-[#4FD1FF]"
              :aria-label="t('blockstream.send.scan')"
              @click="openScanner"
            >
              <BlockstreamIcon name="scan" class="size-5" />
            </button>
          </div>
        </div>
        <p
          v-if="send.recipientProblem.value"
          :id="`${fieldId}-error`"
          class="mt-2 text-[13px] font-semibold text-[#FF6467]"
          role="alert"
        >
          {{ t(`blockstream.send.problem.${send.recipientProblem.value}`) }}
        </p>
        <p
          v-else-if="send.draft.value.fromUri"
          class="mt-2 text-[13px] text-[#00BCFF]"
        >
          {{ t("blockstream.send.fromUri") }}
        </p>
      </div>

      <BlockstreamHint>{{ t("blockstream.send.lesson") }}</BlockstreamHint>

      <div class="mt-auto pt-2">
        <BlockstreamButton block :disabled="!canGoOn" @click="next">
          {{ t("blockstream.common.next") }}
        </BlockstreamButton>
      </div>
    </div>

    <BlockstreamSheet
      v-model:open="send.draft.value.scanning"
      :title="t('blockstream.send.scanTitle')"
    >
      <BlockstreamScanner @read="onScanned" />
      <p
        v-if="scanError"
        class="mt-3 text-[13px] font-semibold text-[#FF6467]"
        role="alert"
      >
        {{ scanError }}
      </p>
    </BlockstreamSheet>
  </div>
</template>

<script setup lang="ts">
/** Send, step one: who gets the bitcoin. */
const { t } = useI18n();
const app = useBlockstream();
const send = useBlockstreamSend();
const format = useBlockstreamFormat();
const fieldId = useId();
const scanError = ref("");

const canGoOn = computed(
  () => Boolean(send.address.value) && !send.recipientProblem.value
);

/** A pasted payment URI is read once the field is left. */
function tidy() {
  const text = send.draft.value.to.trim();
  if (/^bitcoin:/i.test(text)) {
    send.takeRecipient(text);
  } else if (text !== send.draft.value.to) {
    send.draft.value.to = text;
  }
}

async function paste() {
  try {
    const text = await navigator.clipboard.readText();
    if (text.trim()) {
      send.takeRecipient(text);
    }
  } catch {
    app.toast("blockstream.restore.pasteFailed");
  }
}

function openScanner() {
  scanError.value = "";
  send.draft.value.scanning = true;
}

function onScanned(parts: string[]) {
  if (send.takeScanned(parts)) {
    scanError.value = "";
    send.draft.value.scanning = false;
    return;
  }
  scanError.value = t("blockstream.send.notAddress");
}

function next() {
  tidy();
  if (canGoOn.value) {
    app.push({ name: "amount" });
  }
}
</script>
