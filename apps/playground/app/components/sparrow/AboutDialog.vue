<template>
  <SparrowDialog
    title="About Sparrow"
    :width="600"
    @close="dialogs.about.close(null)"
  >
    <div
      class="flex items-center justify-between border-b border-[#e5e5e6] bg-white px-[25px] py-2.5"
    >
      <p class="text-[20px]">Sparrow</p>
      <img src="/sparrow/sparrow.svg" alt="" class="size-[66px]" />
    </div>
    <div class="flex flex-col gap-2.5 px-[25px] pt-4 pb-2 leading-relaxed">
      <p>
        Sparrow is a Bitcoin wallet with the goal of providing greater
        transparency and usability on the path to full financial
        self-sovereignty. It attempts to provide all of the detail about your
        wallet setup, transactions and UTXOs so that you can transact with a
        full understanding of your money.
      </p>
      <p>
        Sparrow can operate in both an online and offline mode. In the online
        mode it connects to a Bitcoin Core node or Electrum server to display
        transaction history. In the offline mode it is useful as a transaction
        editor and as an airgapped multisig coordinator.
      </p>
      <p>
        If you find Sparrow useful, consider donating at
        <a
          class="sp-link"
          href="https://sparrowwallet.com/donate"
          target="_blank"
          rel="noopener noreferrer"
          >https://sparrowwallet.com/donate</a
        >
      </p>
      <p
        class="mt-2 rounded-[3px] border border-[#e0c96a] bg-[#fff6cf] px-3 py-2 text-[12px] text-[#6b5400]"
        :lang="locale"
      >
        {{ t("sparrow.about") }}
      </p>
    </div>
    <template #buttons>
      <button
        type="button"
        class="sp-btn sp-btn-default min-w-18"
        @click="dialogs.about.close(null)"
      >
        Close
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
const { t, locale } = useI18n();
const { dialogs } = useSparrow();
</script>
