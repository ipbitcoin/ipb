<template>
  <SparrowDialog
    title="Welcome to Sparrow"
    :width="600"
    @close="dialogs.welcome.close(null)"
  >
    <div
      class="flex items-center justify-between border-b border-[#e5e5e6] bg-white px-[25px] py-2.5"
    >
      <p class="text-[24px]">Welcome to Sparrow</p>
      <img src="/sparrow/sparrow.svg" alt="" class="size-[66px]" />
    </div>
    <div class="flex min-h-[300px] flex-col gap-[15px] px-[25px] pt-5 pb-4">
      <h3 class="flex items-center gap-2.5 text-[20px]">
        <SparrowIcon
          :name="step === 0 ? 'toggle-off' : 'toggle-on'"
          class="text-[22px]"
          :style="{ color: STEPS[step]?.colour }"
        />
        {{ STEPS[step]?.title }}
      </h3>
      <p
        v-for="line in STEPS[step]?.lines"
        :key="line"
        class="text-[16px] leading-relaxed"
      >
        {{ line }}
      </p>
      <p
        v-if="step === STEPS.length - 1"
        class="rounded-[3px] border border-[#e0c96a] bg-[#fff6cf] px-3 py-2 text-[12px] text-[#6b5400]"
        :lang="locale"
      >
        {{ t("sparrow.welcome") }}
      </p>
      <!-- The status bar below, as it looks for each kind of server. -->
      <div
        class="mt-auto flex h-9 items-center justify-end rounded-[3px] border border-[#c4c4c4] bg-linear-to-b from-[#f3f3f3] to-[#e4e4e4] px-3"
        aria-hidden="true"
      >
        <span
          class="relative h-[18px] w-[34px] rounded-full border border-[#9e9e9e]"
          :style="{ background: STEPS[step]?.toggle }"
        >
          <span
            class="absolute top-px size-[14px] rounded-full border border-[#8c8c8c] bg-linear-to-b from-white to-[#dcdcdc]"
            :class="step === 0 ? 'left-px' : 'left-[16px]'"
          />
        </span>
      </div>
    </div>
    <template #buttons>
      <button
        v-if="step > 0"
        type="button"
        class="sp-btn mr-auto"
        @click="step -= 1"
      >
        Back
      </button>
      <button
        v-if="step < STEPS.length - 1"
        type="button"
        class="sp-btn sp-btn-default min-w-18"
        @click="step += 1"
      >
        Next
      </button>
      <template v-else>
        <button
          type="button"
          class="sp-btn"
          @click="dialogs.welcome.close(true)"
        >
          Done
        </button>
        <button type="button" class="sp-btn sp-btn-default" @click="configure">
          Configure Server
        </button>
      </template>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
const { t, locale } = useI18n();
const { dialogs } = useSparrow();
const step = ref(0);

/** The last step's way on: the server settings, after this closes. */
async function configure() {
  dialogs.welcome.close(true);
  await nextTick();
  dialogs.preferences.open(null);
}

const STEPS = [
  {
    colour: "#a0a1a7",
    lines: [
      "Sparrow is a Bitcoin wallet with a focus on security and usability.",
      "Sparrow can operate in both an online and offline mode. In the online mode it connects to a server to display transaction history. In the offline mode it is useful as a transaction editor and as an airgapped multisig coordinator.",
      "The status bar at the bottom displays the connection status, as demonstrated below:",
    ],
    title: "Introduction",
    toggle: "linear-gradient(#d8d8d8, #efefef)",
  },
  {
    colour: "#e6c200",
    lines: [
      "If you are beginning your journey in self custody, or just storing a small amount, the easiest way to connect Sparrow to the Bitcoin blockchain is via one of the preconfigured public Electrum servers.",
      "However, although Sparrow only connects to servers that have a record of respecting privacy, it is still not ideal as you are sharing your transaction history and balance with them.",
      "A yellow toggle means you are connected to a public server.",
    ],
    title: "Connecting to a Public Server",
    toggle: "linear-gradient(#fff07a, #ffd700)",
  },
  {
    colour: "#50a14f",
    lines: [
      "If you are running your own Bitcoin Core node, you can configure Sparrow to connect to it directly.",
      "This means you are not sharing your transaction data, but be aware Bitcoin Core stores your balance, transactions and public keys unencrypted on that node, which is not ideal for true cold storage.",
      "A green toggle means you are connected to a Bitcoin Core node.",
    ],
    title: "Connecting to a Bitcoin Core node",
    toggle: "linear-gradient(#8fc98e, #50a14f)",
  },
  {
    colour: "#0b99c9",
    lines: [
      "The most private way to connect is to your own Electrum server, which in turn connects to your Bitcoin Core node.",
      "Because these servers index all Bitcoin transactions equally, your wallet transactions are never stored on the server in an identifiable way, and your server forgets your requests immediately after serving them.",
      "A blue toggle means you are connected to a private Electrum server. You're now ready to configure a server and start using Sparrow!",
    ],
    title: "Connecting to a Private Electrum Server",
    toggle: "linear-gradient(#7fcde6, #0b99c9)",
  },
];
</script>
