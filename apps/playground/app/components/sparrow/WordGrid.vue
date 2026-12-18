<template>
  <!-- Seed words in numbered fields, in three columns read top to bottom,
       as Sparrow lays them out. -->
  <div
    class="grid grid-flow-col grid-cols-3 gap-x-4 gap-y-2"
    :style="{
      gridTemplateRows: `repeat(${Math.ceil(words.length / 3)}, auto)`,
    }"
  >
    <div
      v-for="(word, index) in words"
      :key="index"
      class="flex items-center gap-1.5"
    >
      <label
        :for="`${id}-${index}`"
        class="w-6 shrink-0 text-right text-[12px] text-[#6b6b6b]"
        :aria-label="`Word ${index + 1}`"
        >{{ index + 1 }}.</label
      >
      <input
        :id="`${id}-${index}`"
        :value="word"
        class="sp-input sp-mono w-full min-w-0 text-[12px]"
        :readonly="readonly"
        :list="readonly ? undefined : listId"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        :aria-invalid="!readonly && word && !known(word) ? 'true' : undefined"
        @input="update(index, $event)"
        @paste="paste(index, $event)"
        @keydown.enter.prevent="next(index)"
        @keydown.space.prevent="next(index)"
      />
    </div>
    <datalist v-if="!readonly" :id="listId">
      <option v-for="option in suggestions" :key="option" :value="option" />
    </datalist>
  </div>
</template>

<script setup lang="ts">
import { wordlist } from "@scure/bip39/wordlists/english.js";

const props = withDefaults(
  defineProps<{ words: string[]; readonly?: boolean }>(),
  { readonly: false }
);
const emit = defineEmits<{ "update:words": [words: string[]] }>();
const id = useId();
const listId = useId();
const WORDS = new Set(wordlist);
/** The word being typed picks the suggestions, so the list stays short. */
const typing = ref("");

const suggestions = computed(() =>
  typing.value.length < 2
    ? []
    : wordlist.filter((word) => word.startsWith(typing.value)).slice(0, 8)
);

function known(word: string): boolean {
  return WORDS.has(word.trim().toLowerCase());
}

function update(index: number, event: Event) {
  if (!(event.target instanceof HTMLInputElement)) {
    return;
  }
  const value = event.target.value.trim().toLowerCase();
  typing.value = value;
  emit(
    "update:words",
    props.words.map((word, at) => (at === index ? value : word))
  );
}

/** Enter or Space moves on to the next word, as typing a phrase goes. */
function next(index: number) {
  document
    .querySelector<HTMLElement>(`#${CSS.escape(`${id}-${index + 1}`)}`)
    ?.focus();
}

/** A whole phrase pasted into one field fills the fields from there on. */
function paste(index: number, event: ClipboardEvent) {
  const text = event.clipboardData?.getData("text") ?? "";
  const pasted = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (pasted.length < 2) {
    return;
  }
  event.preventDefault();
  emit(
    "update:words",
    props.words.map((word, at) =>
      at >= index && at - index < pasted.length
        ? (pasted[at - index] ?? word)
        : word
    )
  );
}
</script>
