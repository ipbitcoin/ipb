<template>
  <div class="flex h-full flex-col" @keydown="onKey">
    <BlockstreamHeader :title="t('blockstream.restore.title')" />
    <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-4">
      <p
        class="text-[14px] leading-relaxed text-white/65"
        :class="desktop ? 'text-left' : 'text-center'"
      >
        {{ t("blockstream.restore.lead") }}
      </p>

      <div
        class="mt-4 flex gap-2"
        role="group"
        :aria-label="t('blockstream.restore.length')"
        :class="desktop ? 'justify-start' : 'justify-center'"
      >
        <button
          v-for="option in LENGTHS"
          :key="option"
          type="button"
          class="h-9 cursor-pointer rounded-full border px-4 text-[13px] font-semibold transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FD1FF]"
          :class="[
            count === option
              ? 'border-[#00BCFF] bg-[#00BCFF]/12 text-[#00BCFF]'
              : 'border-[#404040] text-white/80 hover:bg-white/5',
            option === 27 && 'opacity-40 hover:bg-transparent',
          ]"
          :aria-pressed="count === option"
          :aria-disabled="option === 27 ? 'true' : undefined"
          :aria-description="
            option === 27 ? t('blockstream.unavailable') : undefined
          "
          :title="option === 27 ? t('blockstream.unavailable') : undefined"
          @click="choose(option)"
        >
          {{ t("blockstream.restore.words", { count: option }) }}
        </button>
      </div>

      <ol
        class="mt-4 grid gap-2"
        :class="desktop ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-3'"
      >
        <li
          v-for="(word, index) in words"
          :key="`${count}-${index}`"
          class="relative"
        >
          <label
            :for="`${fieldId}-${index}`"
            class="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 font-mono text-[11px] text-white/45"
          >
            {{ index + 1 }}
          </label>
          <input
            :id="`${fieldId}-${index}`"
            :ref="(element) => keep(index, element)"
            :value="word"
            type="text"
            :inputmode="desktop ? 'text' : 'none'"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            :aria-label="t('blockstream.restore.word', { number: index + 1 })"
            :aria-invalid="wrong(index) ? 'true' : undefined"
            :data-autofocus="index === 0 ? '' : undefined"
            class="h-10 w-full rounded-lg border bg-[#181818] pr-2 pl-7 text-[14px] font-medium text-white outline-none transition-colors duration-100 focus:border-[#00BCFF]"
            :class="wrong(index) ? 'border-[#FF6467]' : 'border-[#262626]'"
            @focus="active = index"
            @input="onInput(index, $event)"
            @paste="onPaste(index, $event)"
          />
        </li>
      </ol>

      <div class="mt-3 flex items-center justify-between gap-3">
        <BlockstreamButton
          variant="link"
          size="small"
          icon="clipboard"
          @click="paste"
        >
          {{ t("blockstream.restore.paste") }}
        </BlockstreamButton>
        <BlockstreamButton
          v-if="filled > 0"
          variant="link"
          size="small"
          @click="clear"
        >
          {{ t("blockstream.restore.clear") }}
        </BlockstreamButton>
      </div>

      <p
        v-if="error"
        class="mt-3 text-center text-[14px] font-semibold text-[#FF6467]"
        role="alert"
      >
        {{ error }}
      </p>

      <BlockstreamHint tone="warning" class="mt-4">
        {{ t("blockstream.restore.warning") }}
      </BlockstreamHint>

      <div class="mt-auto pt-4">
        <BlockstreamButton
          block
          :disabled="!complete"
          :loading="busy"
          @click="next"
        >
          {{ t("blockstream.common.continue") }}
        </BlockstreamButton>
      </div>
    </div>

    <!-- Suggestions, and on the phone the app's own keyboard: it offers
         only the letters that lead to a word on the list. -->
    <div
      v-if="!desktop || suggestions.length > 0"
      class="shrink-0 border-t border-[#262626] px-2 pt-2"
      :class="desktop ? 'pb-3' : 'bg-[#181818] pb-3'"
    >
      <div
        class="flex min-h-10 flex-wrap items-center justify-center gap-2"
        aria-live="polite"
      >
        <span v-if="suggestions.length > 0" class="sr-only">
          {{ t("blockstream.restore.suggestions") }}
        </span>
        <button
          v-for="suggestion in suggestions"
          :key="suggestion"
          type="button"
          tabindex="-1"
          class="h-9 cursor-pointer rounded-full bg-[#262626] px-4 text-[14px] font-semibold text-white transition-colors duration-100 hover:bg-[#404040]"
          @mousedown.prevent
          @click="pick(suggestion)"
        >
          {{ suggestion }}
        </button>
        <p
          v-if="desktop && suggestions.length > 0"
          class="w-full text-center text-[12px] text-white/45"
        >
          {{ t("blockstream.restore.enterHint") }}
        </p>
      </div>
      <div
        v-if="!desktop"
        class="mt-2 flex flex-col gap-1.5"
        aria-hidden="true"
      >
        <div
          v-for="(row, rowIndex) in KEY_ROWS"
          :key="row"
          class="flex justify-center gap-1"
        >
          <button
            v-for="letter in row"
            :key="letter"
            type="button"
            tabindex="-1"
            class="h-10 max-w-9 flex-1 cursor-pointer rounded-md bg-[#2F2F2F] text-[16px] font-medium text-white transition-colors duration-75 hover:bg-[#404040] disabled:cursor-default disabled:opacity-25"
            :disabled="!letters.has(letter)"
            @mousedown.prevent
            @click="type(letter)"
          >
            {{ letter }}
          </button>
          <button
            v-if="rowIndex === KEY_ROWS.length - 1"
            type="button"
            tabindex="-1"
            class="grid h-10 w-12 cursor-pointer place-items-center rounded-md bg-[#2F2F2F] text-white transition-colors duration-75 hover:bg-[#404040]"
            @mousedown.prevent
            @click="erase"
          >
            <BlockstreamIcon name="backspace" class="size-5" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  isBip39Word,
  nextLetters,
  wordsStartingWith,
} from "~/utils/blockstream";
import { isValidMnemonic, normalizeMnemonic } from "~/utils/wallet";

/**
 * Restore from a recovery phrase: 12 or 24 words, typed on the app's own
 * keyboard on the phone, or in fields with suggestions on the computer.
 */
const { t } = useI18n();
const app = useBlockstream();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");
const fieldId = useId();

const LENGTHS = [12, 24, 27] as const;
const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"] as const;

const count = ref<12 | 24>(12);
const words = ref<string[]>(Array.from({ length: 12 }, () => ""));
const active = ref(0);
const error = ref("");
const busy = ref(false);
const fields: (HTMLInputElement | null)[] = [];

function keep(index: number, element: unknown) {
  fields[index] = element instanceof HTMLInputElement ? element : null;
}

function focusField(index: number) {
  const target = Math.min(Math.max(index, 0), count.value - 1);
  active.value = target;
  fields[target]?.focus({ preventScroll: false });
}

function choose(option: (typeof LENGTHS)[number]) {
  if (option === 27) {
    // 27 words carry a passphrase the playground leaves out.
    app.toast("blockstream.unavailable");
    return;
  }
  count.value = option;
  words.value = Array.from(
    { length: option },
    (_, index) => words.value[index] ?? ""
  );
  error.value = "";
}

const current = computed(() => words.value[active.value] ?? "");
const finished = computed(() => isBip39Word(current.value));
/** Words that fit what is typed; none once it is a word nothing extends. */
const suggestions = computed(() => {
  const found = wordsStartingWith(current.value, desktop.value ? 6 : 4);
  return finished.value && found.length === 1 ? [] : found;
});
const letters = computed(() => nextLetters(current.value));
const filled = computed(() => words.value.filter(Boolean).length);
const complete = computed(() => words.value.every((word) => isBip39Word(word)));

/** A word left unfinished or misspelt, once the person moved on. */
function wrong(index: number): boolean {
  const word = words.value[index] ?? "";
  return Boolean(word) && index !== active.value && !isBip39Word(word);
}

function setWord(index: number, value: string) {
  const updated = [...words.value];
  updated[index] = value;
  words.value = updated;
  error.value = "";
}

/** The word fills in, and the next empty field takes over. */
function pick(word: string) {
  setWord(active.value, word);
  if (active.value < count.value - 1) {
    focusField(active.value + 1);
  }
}

/**
 * On the phone, a finished word moves on to the next field by itself,
 * once no longer word starts with it ("act" waits: "action" might follow).
 */
function settle(index: number) {
  const word = words.value[index] ?? "";
  if (
    !desktop.value &&
    isBip39Word(word) &&
    wordsStartingWith(word, 2).length === 1 &&
    index < count.value - 1
  ) {
    focusField(index + 1);
  }
}

function type(letter: string) {
  if (!letters.value.has(letter)) {
    return;
  }
  setWord(active.value, `${current.value}${letter}`);
  settle(active.value);
}

function erase() {
  if (current.value) {
    setWord(active.value, current.value.slice(0, -1));
  } else if (active.value > 0) {
    focusField(active.value - 1);
  }
}

function onInput(index: number, event: Event) {
  if (!(event.target instanceof HTMLInputElement)) {
    return;
  }
  const value = event.target.value.toLowerCase().replaceAll(/[^a-z]/g, "");
  // Like the app's keyboard, only letters that lead to a word go in.
  const kept =
    !value || wordsStartingWith(value, 1).length > 0
      ? value
      : (words.value[index] ?? "");
  event.target.value = kept;
  setWord(index, kept);
  settle(index);
}

/** A whole phrase pasted into any field spreads over all of them. */
function spread(text: string): boolean {
  const pasted = normalizeMnemonic(text).split(" ").filter(Boolean);
  if (pasted.length < 2) {
    return false;
  }
  if (pasted.length === 12 || pasted.length === 24) {
    count.value = pasted.length;
  }
  words.value = Array.from(
    { length: count.value },
    (_, index) => pasted[index] ?? ""
  );
  error.value = "";
  focusField(Math.min(pasted.length, count.value - 1));
  return true;
}

function onPaste(index: number, event: ClipboardEvent) {
  const text = event.clipboardData?.getData("text") ?? "";
  if (spread(text)) {
    event.preventDefault();
  } else {
    active.value = index;
  }
}

async function paste() {
  try {
    const text = await navigator.clipboard.readText();
    if (!spread(text)) {
      app.toast("blockstream.restore.pasteNothing");
    }
  } catch {
    app.toast("blockstream.restore.pasteFailed");
  }
}

function clear() {
  words.value = Array.from({ length: count.value }, () => "");
  error.value = "";
  focusField(0);
}

/** Keys typed anywhere on the screen go to the active word. */
function onKey(event: KeyboardEvent) {
  const inField = event.target instanceof HTMLInputElement;
  if (event.key === "Enter" || (event.key === " " && inField)) {
    if (inField && suggestions.value[0]) {
      event.preventDefault();
      pick(suggestions.value[0]);
    } else if (inField && event.key === " " && finished.value) {
      event.preventDefault();
      focusField(active.value + 1);
    }
    return;
  }
  if (inField || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  if (/^[a-z]$/i.test(event.key)) {
    event.preventDefault();
    fields[active.value]?.focus();
    type(event.key.toLowerCase());
  }
}

async function next() {
  if (!complete.value || busy.value) {
    return;
  }
  const phrase = words.value.join(" ");
  if (!isValidMnemonic(phrase)) {
    error.value = t("blockstream.restore.invalid");
    return;
  }
  busy.value = true;
  const known = await app.restoredWallet(phrase);
  busy.value = false;
  // A wallet locked out by wrong PINs may be restored again; one that
  // still opens is already here.
  if (known && known.attempts > 0) {
    error.value = t("blockstream.restore.already");
    return;
  }
  app.push({ mnemonic: phrase, name: "pin", purpose: "restore" });
}
</script>
