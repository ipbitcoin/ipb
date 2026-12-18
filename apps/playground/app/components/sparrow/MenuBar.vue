<template>
  <MenubarRoot class="sp-menubar" aria-label="Sparrow">
    <MenubarMenu>
      <MenubarTrigger class="sp-menubar-item">File</MenubarTrigger>
      <MenubarPortal disabled>
        <MenubarContent class="sp-menu" align="start" :side-offset="0">
          <MenubarItem class="sp-menu-item" @select="actions.newWallet()">
            New Wallet
          </MenubarItem>
          <MenubarItem class="sp-menu-item" @select="actions.openWallet()">
            Open Wallet...
            <span class="sp-menu-shortcut">{{ shortcut("O") }}</span>
          </MenubarItem>
          <MenubarSub>
            <MenubarSubTrigger class="sp-menu-item">
              Open Transaction
              <span class="sp-menu-shortcut" aria-hidden="true">▸</span>
            </MenubarSubTrigger>
            <MenubarPortal disabled>
              <MenubarSubContent class="sp-menu" :side-offset="2">
                <MenubarItem
                  class="sp-menu-item"
                  @select="actions.openTransactionFromId()"
                >
                  From ID...
                </MenubarItem>
                <MenubarItem
                  class="sp-menu-item"
                  @select="actions.openTransactionFromText()"
                >
                  From Text...
                </MenubarItem>
              </MenubarSubContent>
            </MenubarPortal>
          </MenubarSub>
          <MenubarSeparator class="sp-menu-separator" />
          <MenubarItem class="sp-menu-item" @select="actions.importWallet()">
            Import Wallet...
          </MenubarItem>
          <MenubarItem
            class="sp-menu-item"
            :disabled="!actions.currentWallet.value"
            @select="actions.exportWallet()"
          >
            Export Wallet...
          </MenubarItem>
          <MenubarSeparator class="sp-menu-separator" />
          <MenubarItem
            class="sp-menu-item"
            @select="dialogs.preferences.open(null)"
          >
            Settings...
            <span class="sp-menu-shortcut">{{ shortcut(",") }}</span>
          </MenubarItem>
          <MenubarSeparator class="sp-menu-separator" />
          <MenubarItem
            class="sp-menu-item"
            :disabled="!walletInFront"
            @select="actions.renameWallet()"
          >
            Rename Wallet...
          </MenubarItem>
          <MenubarItem
            class="sp-menu-item"
            :disabled="!actions.currentWallet.value"
            @select="actions.deleteWallet()"
          >
            Delete Wallet...
          </MenubarItem>
          <MenubarItem
            class="sp-menu-item"
            :disabled="!actions.current.value"
            @select="closeCurrent"
          >
            Close Tab
          </MenubarItem>
        </MenubarContent>
      </MenubarPortal>
    </MenubarMenu>

    <MenubarMenu>
      <MenubarTrigger class="sp-menubar-item">View</MenubarTrigger>
      <MenubarPortal disabled>
        <MenubarContent class="sp-menu" align="start" :side-offset="0">
          <MenubarSub>
            <MenubarSubTrigger class="sp-menu-item">
              Bitcoin Unit
              <span class="sp-menu-shortcut" aria-hidden="true">▸</span>
            </MenubarSubTrigger>
            <MenubarPortal disabled>
              <MenubarSubContent class="sp-menu" :side-offset="2">
                <MenubarRadioGroup
                  :model-value="settings.unit"
                  @update:model-value="setUnit"
                >
                  <MenubarRadioItem
                    v-for="option in UNITS"
                    :key="option.value"
                    :value="option.value"
                    class="sp-menu-item relative"
                  >
                    <MenubarItemIndicator
                      class="absolute left-2 inline-flex text-[10px]"
                    >
                      <SparrowIcon name="circle" class="text-[7px]" />
                    </MenubarItemIndicator>
                    {{ option.label }}
                  </MenubarRadioItem>
                </MenubarRadioGroup>
              </MenubarSubContent>
            </MenubarPortal>
          </MenubarSub>
          <MenubarSub>
            <MenubarSubTrigger class="sp-menu-item">
              Unit Format
              <span class="sp-menu-shortcut" aria-hidden="true">▸</span>
            </MenubarSubTrigger>
            <MenubarPortal disabled>
              <MenubarSubContent class="sp-menu" :side-offset="2">
                <MenubarRadioGroup
                  :model-value="settings.unitFormat"
                  @update:model-value="setFormat"
                >
                  <MenubarRadioItem
                    v-for="option in FORMATS"
                    :key="option.value"
                    :value="option.value"
                    class="sp-menu-item relative"
                  >
                    <MenubarItemIndicator
                      class="absolute left-2 inline-flex text-[10px]"
                    >
                      <SparrowIcon name="circle" class="text-[7px]" />
                    </MenubarItemIndicator>
                    {{ option.label }}
                  </MenubarRadioItem>
                </MenubarRadioGroup>
              </MenubarSubContent>
            </MenubarPortal>
          </MenubarSub>
          <MenubarSeparator class="sp-menu-separator" />
          <MenubarCheckboxItem
            v-model="settings.hideAmounts"
            class="sp-menu-item relative"
          >
            <MenubarItemIndicator class="absolute left-2 inline-flex">
              <SparrowIcon name="check" class="text-[10px]" />
            </MenubarItemIndicator>
            Hide Amounts
            <span class="sp-menu-shortcut">{{ shortcut("H", true) }}</span>
          </MenubarCheckboxItem>
          <MenubarSeparator class="sp-menu-separator" />
          <MenubarSub>
            <MenubarSubTrigger
              class="sp-menu-item"
              :disabled="!actions.currentWallet.value"
            >
              Go To
              <span class="sp-menu-shortcut" aria-hidden="true">▸</span>
            </MenubarSubTrigger>
            <MenubarPortal disabled>
              <MenubarSubContent class="sp-menu" :side-offset="2">
                <MenubarItem
                  v-for="item in SPARROW_FUNCTIONS"
                  :key="item"
                  class="sp-menu-item capitalize"
                  @select="goTo(item)"
                >
                  {{ item === "utxos" ? "UTXOs" : item }}
                </MenubarItem>
              </MenubarSubContent>
            </MenubarPortal>
          </MenubarSub>
          <MenubarItem
            class="sp-menu-item"
            :disabled="!actions.currentWallet.value"
            @select="emit('refresh')"
          >
            Refresh Wallet
            <span class="sp-menu-shortcut">{{ shortcut("R") }}</span>
          </MenubarItem>
          <MenubarItem
            class="sp-menu-item"
            :disabled="!actions.currentWallet.value?.keystore.sealed"
            @select="actions.lockWallet()"
          >
            Lock Wallet
            <span class="sp-menu-shortcut">{{ shortcut("L") }}</span>
          </MenubarItem>
        </MenubarContent>
      </MenubarPortal>
    </MenubarMenu>

    <MenubarMenu>
      <MenubarTrigger class="sp-menubar-item">Tools</MenubarTrigger>
      <MenubarPortal disabled>
        <MenubarContent class="sp-menu" align="start" :side-offset="0">
          <MenubarItem class="sp-menu-item" disabled>
            Sign/Verify Message
          </MenubarItem>
          <MenubarItem class="sp-menu-item" disabled>Send To Many</MenubarItem>
          <MenubarItem class="sp-menu-item" disabled>
            Sweep Private Key
          </MenubarItem>
          <MenubarSeparator class="sp-menu-separator" />
          <MenubarItem class="sp-menu-item" disabled
            >Verify Download</MenubarItem
          >
          <MenubarItem class="sp-menu-item" disabled>Restart In</MenubarItem>
        </MenubarContent>
      </MenubarPortal>
    </MenubarMenu>

    <MenubarMenu>
      <MenubarTrigger class="sp-menubar-item">Help</MenubarTrigger>
      <MenubarPortal disabled>
        <MenubarContent class="sp-menu" align="start" :side-offset="0">
          <MenubarItem
            class="sp-menu-item"
            @select="dialogs.welcome.open(null)"
          >
            Show Introduction
          </MenubarItem>
          <MenubarItem class="sp-menu-item" as-child>
            <a
              href="https://sparrowwallet.com/docs/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Show Online Documentation
            </a>
          </MenubarItem>
          <MenubarItem class="sp-menu-item" @select="dialogs.about.open(null)">
            About Sparrow
          </MenubarItem>
        </MenubarContent>
      </MenubarPortal>
    </MenubarMenu>
  </MenubarRoot>
</template>

<script setup lang="ts">
import { SPARROW_FUNCTIONS } from "~/composables/useSparrow";
import type { SparrowFunction } from "~/composables/useSparrow";

const emit = defineEmits<{ refresh: [] }>();
const { shortcut } = useSparrowShortcuts();
const store = usePlaygroundStore();
const sparrow = useSparrow();
const { dialogs } = sparrow;
const actions = useSparrowActions();
const settings = computed(() => store.value.sparrow);

const UNITS = [
  { label: "Auto", value: "auto" },
  { label: "BTC", value: "btc" },
  { label: "sats", value: "sats" },
] as const;

const FORMATS = [
  { label: "1,234.56", value: "dot" },
  { label: "1.234,56", value: "comma" },
  { label: "1 234,56", value: "space" },
] as const;

const walletInFront = computed(() => {
  const kind = actions.current.value?.kind;
  return kind === "wallet" || kind === "draft";
});

function setUnit(value: unknown) {
  if (value === "auto" || value === "btc" || value === "sats") {
    store.value.sparrow.unit = value;
  }
}

function setFormat(value: unknown) {
  if (value === "dot" || value === "comma" || value === "space") {
    store.value.sparrow.unitFormat = value;
  }
}

function closeCurrent() {
  const tab = actions.current.value;
  if (tab) {
    actions.closeTab(tab.id);
  }
}

function goTo(value: SparrowFunction) {
  const tab = actions.current.value;
  if (tab?.kind === "wallet") {
    sparrow.showFunction(tab.id, value);
  }
}
</script>
