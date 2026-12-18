<template>
  <SparrowDialog
    title="Add Keystore"
    :width="820"
    :modal="false"
    :inert="Boolean(dialogs.scan.current.value)"
    @close="dialogs.keystore.close(null)"
  >
    <div class="flex min-h-[460px]">
      <div
        class="sp-list-menu w-[160px]!"
        role="tablist"
        aria-orientation="vertical"
      >
        <button
          v-for="tab in TABS"
          :id="`${titleId}-${tab.id}`"
          :key="tab.id"
          type="button"
          role="tab"
          class="sp-list-item max-h-32 px-5"
          :aria-selected="source === tab.id"
          :aria-controls="`${titleId}-panel`"
          :tabindex="source === tab.id ? 0 : -1"
          @click="source = tab.id"
          @keydown.down.prevent="step(1)"
          @keydown.up.prevent="step(-1)"
        >
          <SparrowIcon :name="tab.icon" class="text-[20px]" />
          {{ tab.label }}
        </button>
        <div class="flex-1" />
      </div>

      <SparrowUsbKeystore
        v-if="source === 'usb'"
        :id="`${titleId}-panel`"
        role="tabpanel"
        :aria-labelledby="`${titleId}-usb`"
        class="min-w-0 flex-1"
        @done="dialogs.keystore.close($event)"
      />
      <SparrowAirgappedKeystore
        v-else-if="source === 'airgapped'"
        :id="`${titleId}-panel`"
        role="tabpanel"
        :aria-labelledby="`${titleId}-airgapped`"
        class="min-w-0 flex-1"
        @done="dialogs.keystore.close($event)"
      />
      <div
        v-else
        :id="`${titleId}-panel`"
        class="min-w-0 flex-1 overflow-y-auto bg-(--sp-bg)"
        role="tabpanel"
        :aria-labelledby="`${titleId}-software`"
      >
        <section class="border border-[#e5e5e6] bg-white">
          <div class="flex items-center gap-2.5 py-2.5 pr-5 pl-2.5">
            <img src="/sparrow/seed.svg" alt="" class="size-[50px]" />
            <div class="min-w-0 flex-1">
              <h3 :id="titleId">Mnemonic Words (BIP39)</h3>
              <p
                class="mt-1 text-[13px]"
                :class="error ? 'text-(--sp-red)' : 'text-[#767676]'"
                role="status"
              >
                {{ error || description }}
              </p>
            </div>
            <div v-if="stage === 'closed'" class="sp-segmented">
              <button type="button" class="sp-btn" @click="enter(size)">
                Use {{ size }} Words
              </button>
              <DropdownMenuRoot>
                <DropdownMenuTrigger
                  class="sp-btn px-1.5"
                  aria-label="Choose the number of words"
                >
                  <svg viewBox="0 0 8 5" class="w-2" aria-hidden="true">
                    <path d="M0 0h8L4 5z" fill="currentColor" />
                  </svg>
                </DropdownMenuTrigger>
                <DropdownMenuPortal disabled>
                  <DropdownMenuContent class="sp-menu min-w-36!" align="end">
                    <DropdownMenuItem
                      v-for="count in SIZES"
                      :key="count"
                      class="sp-menu-item"
                      @select="enter(count)"
                    >
                      Use {{ count }} Words
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenuPortal>
              </DropdownMenuRoot>
            </div>
          </div>

          <div
            v-if="stage !== 'closed'"
            class="border-t border-[#e5e5e6] px-[30px] py-4"
            :aria-labelledby="titleId"
            role="group"
          >
            <template v-if="stage === 'ask'">
              <p class="py-6 leading-relaxed whitespace-pre-line">
                Have these {{ words.length }} words been written down? In the
                next step, you will need to re-enter them.
              </p>
            </template>
            <template v-else-if="stage === 'ready'">
              <div class="flex items-center gap-3 py-2">
                <span>Derivation path</span>
                <input
                  class="sp-input sp-mono w-52"
                  :value="DERIVATION"
                  readonly
                  aria-label="Derivation path"
                />
              </div>
              <p class="py-2 text-[12px] text-[#6b6b6b]">
                Native Segwit (BIP84): the standard derivation for single
                signature wallets.
              </p>
            </template>
            <template v-else>
              <SparrowWordGrid
                :words="stage === 'reenter' ? confirmWords : words"
                :readonly="stage === 'generated'"
                @update:words="setWords"
              />
              <p
                v-if="stage === 'enter' || stage === 'reenter'"
                class="mt-3 flex items-center gap-2 text-[12px] text-[#8a5a00]"
                :lang="locale"
              >
                <SparrowIcon
                  name="warning"
                  class="text-[12px] text-[#e8b500]"
                />
                {{ t("sparrow.realSeed") }}
              </p>
              <div
                v-if="stage === 'enter' || stage === 'generated'"
                class="mt-4 flex flex-wrap items-center gap-3"
              >
                <label class="flex items-center gap-2">
                  <input
                    v-model="usePassphrase"
                    type="checkbox"
                    class="sp-check"
                  />
                  Use passphrase?
                </label>
                <template v-if="usePassphrase">
                  <label :for="`${titleId}-pass`">Passphrase:</label>
                  <input
                    :id="`${titleId}-pass`"
                    v-model="passphrase"
                    class="sp-input w-64"
                    placeholder="Leave blank for none"
                    autocomplete="off"
                  />
                </template>
              </div>
              <p
                v-if="
                  usePassphrase && (stage === 'enter' || stage === 'generated')
                "
                class="mt-2 text-[12px] text-[#6b6b6b]"
              >
                Advanced feature: a passphrase provides optional added security,
                but it is not stored so it must be remembered!
              </p>
            </template>

            <div class="mt-5 flex items-center justify-end gap-2.5">
              <span
                v-if="invalid"
                class="mr-auto flex items-center gap-1.5 text-(--sp-red)"
              >
                <SparrowIcon name="error" class="text-[12px]" />
                Invalid checksum
              </span>
              <span
                v-else-if="valid && stage === 'enter'"
                class="mr-auto flex items-center gap-1.5 text-(--sp-green)"
              >
                <SparrowIcon name="check" class="text-[12px]" />
                Valid checksum
              </span>
              <template v-if="stage === 'enter'">
                <button type="button" class="sp-btn" @click="generate">
                  Generate New
                </button>
                <button
                  type="button"
                  class="sp-btn sp-btn-default"
                  :disabled="!valid"
                  title="Create the keystore from the provided word list"
                  @click="stage = 'ready'"
                >
                  Create Keystore
                </button>
              </template>
              <template v-else-if="stage === 'generated'">
                <button type="button" class="sp-btn" @click="generate">
                  Generate New
                </button>
                <button
                  type="button"
                  class="sp-btn sp-btn-default"
                  title="Confirm you have recorded the generated word list"
                  @click="stage = 'ask'"
                >
                  Confirm Backup...
                </button>
              </template>
              <template v-else-if="stage === 'ask'">
                <button
                  type="button"
                  class="sp-btn"
                  @click="stage = 'generated'"
                >
                  Back
                </button>
                <button
                  type="button"
                  class="sp-btn sp-btn-default"
                  title="Re-enter the generated word list to confirm your backup is correct"
                  @click="reenter"
                >
                  Re-enter Words...
                </button>
              </template>
              <template v-else-if="stage === 'reenter'">
                <button
                  type="button"
                  class="sp-btn"
                  @click="stage = 'generated'"
                >
                  Back
                </button>
                <button
                  type="button"
                  class="sp-btn sp-btn-default"
                  :disabled="confirmWords.some((word) => !word)"
                  @click="checkBackup"
                >
                  Create Keystore
                </button>
              </template>
              <button
                v-else
                type="button"
                class="sp-btn sp-btn-default"
                @click="finish"
              >
                Import Keystore
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
    <template #buttons>
      <button
        type="button"
        class="sp-btn"
        @click="dialogs.keystore.close(null)"
      >
        Cancel
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
import { generateMnemonic, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english.js";

import type { KeystoreSource } from "~/composables/useSparrow";
import { DERIVATION } from "~/utils/sparrow";
import type { SparrowGlyph } from "~/utils/sparrowGlyphs";

const props = defineProps<{ initial: KeystoreSource }>();
const { t, locale } = useI18n();
const { dialogs } = useSparrow();
const titleId = useId();

const TABS: { id: KeystoreSource; label: string; icon: SparrowGlyph }[] = [
  { icon: "usb", id: "usb", label: "Connected Hardware Wallet" },
  { icon: "sd-card", id: "airgapped", label: "Airgapped Hardware Wallet" },
  { icon: "laptop", id: "software", label: "Software Wallet" },
];
const source = ref<KeystoreSource>(props.initial);

function step(by: number) {
  const index = TABS.findIndex((tab) => tab.id === source.value);
  const next = TABS[(index + by + TABS.length) % TABS.length];
  if (next) {
    source.value = next.id;
    nextTick(() =>
      document
        .querySelector<HTMLElement>(`#${CSS.escape(`${titleId}-${next.id}`)}`)
        ?.focus()
    );
  }
}

const SIZES = [12, 15, 18, 21, 24] as const;

type Stage = "closed" | "enter" | "generated" | "ask" | "reenter" | "ready";
const stage = ref<Stage>("closed");
const size = ref(12);
const words = ref<string[]>([]);
const confirmWords = ref<string[]>([]);
const usePassphrase = ref(false);
const passphrase = ref("");
const error = ref("");

const DESCRIPTIONS: Record<Stage, string> = {
  ask: "Confirm words have been recorded",
  closed: "Create or enter seed",
  enter: "Generate new or enter existing",
  generated: "Write down words before re-entering",
  ready: "Ready to import",
  reenter: "Confirm backup by re-entering words",
};
const description = computed(() => DESCRIPTIONS[stage.value]);

const phrase = computed(() => words.value.join(" "));
const complete = computed(() => words.value.every(Boolean));
const valid = computed(
  () => complete.value && validateMnemonic(phrase.value, wordlist)
);
const invalid = computed(
  () => stage.value === "enter" && complete.value && !valid.value
);

function enter(count: number) {
  size.value = count;
  words.value = Array.from({ length: count }, () => "");
  error.value = "";
  stage.value = "enter";
}

function generate() {
  words.value = generateMnemonic(wordlist, (size.value * 32) / 3).split(" ");
  error.value = "";
  stage.value = "generated";
}

function reenter() {
  confirmWords.value = Array.from({ length: words.value.length }, () => "");
  stage.value = "reenter";
}

function setWords(next: string[]) {
  error.value = "";
  if (stage.value === "reenter") {
    confirmWords.value = next;
  } else {
    words.value = next;
  }
}

function checkBackup() {
  if (confirmWords.value.join(" ") === phrase.value) {
    error.value = "";
    stage.value = "ready";
  } else {
    error.value =
      "Import Error: confirmation words did not match generated mnemonic";
  }
}

function finish() {
  dialogs.keystore.close({
    kind: "seed",
    mnemonic: phrase.value,
    passphrase: usePassphrase.value ? passphrase.value : "",
  });
}
</script>
