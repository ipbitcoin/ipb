<template>
  <div
    class="flex h-full min-h-0 w-full flex-col"
    :class="framed && 'mx-auto max-w-[560px]'"
  >
    <BlockstreamWelcome v-if="route.name === 'welcome'" />
    <BlockstreamSetup v-else-if="route.name === 'setup'" />
    <BlockstreamRestore v-else-if="route.name === 'restore'" />
    <BlockstreamPinSetup
      v-else-if="route.name === 'pin'"
      :purpose="route.purpose"
      :mnemonic="route.mnemonic"
    />
    <BlockstreamWallets v-else-if="route.name === 'wallets'" />
    <BlockstreamLogin
      v-else-if="route.name === 'login'"
      :wallet-id="route.walletId"
    />
    <BlockstreamAppSettings v-else-if="route.name === 'appSettings'" />
    <BlockstreamWalletDetails v-else-if="route.name === 'walletDetails'" />
    <BlockstreamBackup v-else-if="route.name === 'backup'" />
    <BlockstreamReceive v-else-if="route.name === 'receive'" />
    <BlockstreamSend v-else-if="route.name === 'send'" />
    <BlockstreamAmount v-else-if="route.name === 'amount'" />
    <BlockstreamCoinSelection v-else-if="route.name === 'coins'" />
    <BlockstreamConfirm v-else-if="route.name === 'confirm'" />
    <BlockstreamQrSign v-else-if="route.name === 'qrSign'" />
    <BlockstreamSent
      v-else-if="route.name === 'sent'"
      :txid="route.txid"
      :amount="route.amount"
    />
    <BlockstreamTxDetails v-else-if="route.name === 'tx'" :txid="route.txid" />
    <BlockstreamJadeIntro v-else-if="route.name === 'jadeIntro'" />
    <BlockstreamJadeSearch v-else-if="route.name === 'jadeSearch'" />
    <BlockstreamQrUnlock
      v-else-if="route.name === 'qrUnlock'"
      :after="route.after"
    />
    <BlockstreamImportPubkey v-else-if="route.name === 'importPubkey'" />
    <BlockstreamMobileWallet
      v-else-if="route.name === 'wallet'"
      :tab="route.tab"
    />
  </div>
</template>

<script setup lang="ts">
import type { BlockstreamRoute } from "~/composables/useBlockstream";

/** Renders one route, as a phone screen, a desktop page or a drawer page. */
defineProps<{ route: BlockstreamRoute }>();
const layout = useBlockstreamLayout();
const inDrawer = useBlockstreamInDrawer();

/** Desktop pages keep a readable column in the middle of the window. */
const framed = computed(() => layout.value === "desktop" && !inDrawer);
</script>
