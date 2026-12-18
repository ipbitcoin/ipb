<template>
  <div class="flex flex-col gap-5">
    <div v-if="!desktop" class="grid grid-cols-2 gap-2">
      <BlockstreamButton icon="send" size="medium" @click="send.start()">
        {{ t("blockstream.home.send") }}
      </BlockstreamButton>
      <BlockstreamButton
        icon="receive"
        size="medium"
        variant="outline"
        @click="app.push({ name: 'receive' })"
      >
        {{ t("blockstream.home.receive") }}
      </BlockstreamButton>
    </div>
    <section :aria-labelledby="titleId">
      <h2
        :id="titleId"
        class="mb-2 text-[17px] font-bold"
        :class="desktop && 'sr-only'"
      >
        {{ t("blockstream.transact.latest") }}
      </h2>
      <div
        v-if="!runtime?.loaded.value"
        class="flex flex-col gap-2"
        aria-hidden="true"
      >
        <span
          v-for="index in 3"
          :key="index"
          class="h-16 animate-pulse rounded-lg bg-white/6 motion-reduce:animate-none"
        />
      </div>
      <ul v-else-if="txs.length > 0" class="flex flex-col gap-2">
        <li v-for="tx in txs" :key="tx.txid">
          <BlockstreamTxRow :tx="tx" />
        </li>
      </ul>
      <div
        v-else
        class="flex flex-col items-center gap-3 rounded-lg border border-dashed border-[#404040] px-6 py-10 text-center"
      >
        <BlockstreamIcon name="transact" class="size-8 text-white/40" />
        <p class="text-[15px] font-semibold">
          {{ t("blockstream.transact.empty") }}
        </p>
        <p class="text-[13px] leading-relaxed text-white/60">
          {{ t("blockstream.transact.emptyBody") }}
        </p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
/** Transact: Send, Receive and the wallet's latest transactions. */
const { t } = useI18n();
const app = useBlockstream();
const send = useBlockstreamSend();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");
const titleId = useId();
const runtime = computed(() => app.runtime.value);
const txs = computed(() => runtime.value?.txs.value ?? []);
</script>
