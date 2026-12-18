<template>
  <div class="flex h-full flex-col">
    <BlockstreamHeader
      :title="title"
      :on-back="step === 'intro' || step === 'done' ? undefined : back"
    />
    <div class="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pb-6">
      <template v-if="step === 'intro'">
        <p class="text-[15px] leading-relaxed text-white/70">
          {{ t("blockstream.backup.introLead") }}
        </p>
        <ul class="mt-5 flex flex-col gap-3">
          <li
            v-for="tip in TIPS"
            :key="tip.key"
            class="flex gap-3 rounded-lg border border-[#262626] bg-[#181818] p-4"
          >
            <BlockstreamIcon
              :name="tip.icon"
              class="mt-0.5 size-6 shrink-0 text-[#00BCFF]"
            />
            <div>
              <p class="text-[15px] font-semibold">
                {{ t(`blockstream.backup.${tip.key}`) }}
              </p>
              <p class="mt-0.5 text-[13px] leading-relaxed text-white/60">
                {{ t(`blockstream.backup.${tip.key}Body`) }}
              </p>
            </div>
          </li>
        </ul>
        <BlockstreamHint class="mt-5">{{
          t("blockstream.backup.lesson")
        }}</BlockstreamHint>
        <div class="mt-auto pt-6">
          <BlockstreamButton block @click="step = 'pin'">
            {{ t("blockstream.backup.show") }}
          </BlockstreamButton>
        </div>
      </template>

      <template v-else-if="step === 'pin'">
        <p class="mt-2 text-center text-[22px] font-bold">
          {{ t("blockstream.backup.pinTitle") }}
        </p>
        <p class="mt-2 text-center text-[14px] leading-relaxed text-white/60">
          {{ t("blockstream.backup.pinLead") }}
        </p>
        <BlockstreamPinPad
          v-model="pin"
          class="mt-8 w-full"
          :label="t('blockstream.backup.pinTitle')"
          :error="error"
          :busy="busy"
          @complete="unlock"
        />
      </template>

      <template v-else-if="step === 'words'">
        <p class="text-[14px] leading-relaxed text-white/65">
          {{ t("blockstream.backup.wordsLead") }}
        </p>
        <p
          v-if="pages > 1"
          class="mt-4 text-[13px] font-semibold text-[#00BCFF]"
          aria-live="polite"
        >
          {{ t("blockstream.backup.page", { page: page + 1, pages }) }}
        </p>
        <ol
          class="mt-3 grid gap-2"
          :class="desktop ? 'grid-cols-3' : 'grid-cols-2'"
          :start="pageStart + 1"
        >
          <li
            v-for="(word, index) in shownWords"
            :key="pageStart + index"
            class="flex items-baseline gap-2 rounded-lg border border-[#262626] bg-[#181818] px-3 py-2.5"
          >
            <span
              class="w-6 shrink-0 text-right font-mono text-[12px] text-white/45"
              aria-hidden="true"
            >
              {{ pageStart + index + 1 }}
            </span>
            <span class="text-[16px] font-semibold">{{ word }}</span>
          </li>
        </ol>
        <div class="mt-auto flex gap-2 pt-6">
          <BlockstreamButton
            v-if="page > 0"
            class="flex-1"
            variant="outline"
            @click="page -= 1"
          >
            {{ t("blockstream.common.back") }}
          </BlockstreamButton>
          <BlockstreamButton class="flex-1" @click="nextPage">
            {{
              page < pages - 1
                ? t("blockstream.common.next")
                : t("blockstream.backup.check")
            }}
          </BlockstreamButton>
        </div>
      </template>

      <template v-else-if="step === 'check'">
        <p class="text-[14px] leading-relaxed text-white/65">
          {{ t("blockstream.backup.checkLead") }}
        </p>
        <p
          v-if="error"
          class="mt-3 text-[14px] font-semibold text-[#FF6467]"
          role="alert"
        >
          {{ error }}
        </p>

        <template v-if="!desktop">
          <p
            class="mt-4 text-[13px] font-semibold text-[#00BCFF]"
            aria-live="polite"
          >
            {{
              t("blockstream.backup.round", {
                round: round + 1,
                rounds: rounds.length,
              })
            }}
          </p>
          <fieldset class="mt-2">
            <legend class="text-[22px] font-bold">
              {{
                t("blockstream.backup.which", {
                  number: (rounds[round]?.position ?? 0) + 1,
                })
              }}
            </legend>
            <div class="mt-4 grid grid-cols-2 gap-2">
              <button
                v-for="choice in rounds[round]?.choices ?? []"
                :key="`${round}-${choice}`"
                type="button"
                class="h-14 cursor-pointer rounded-lg border border-[#404040] bg-[#181818] text-[16px] font-semibold transition-colors duration-100 hover:border-[#00BCFF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4FD1FF]"
                @click="answer(choice)"
              >
                {{ choice }}
              </button>
            </div>
          </fieldset>
        </template>

        <form v-else class="mt-4 grid gap-3" @submit.prevent="checkTyped">
          <label
            v-for="(position, index) in positions"
            :key="position"
            class="flex flex-col gap-1.5 text-[13px] font-semibold text-white/70"
          >
            {{ t("blockstream.backup.which", { number: position + 1 }) }}
            <input
              v-model="typed[index]"
              type="text"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              :data-autofocus="index === 0 ? '' : undefined"
              class="h-11 rounded-lg border border-[#404040] bg-[#181818] px-4 text-[15px] font-medium text-white outline-none focus:border-[#00BCFF]"
            />
          </label>
          <BlockstreamButton
            class="mt-2"
            block
            :disabled="typed.some((word) => !word.trim())"
            @click="checkTyped"
          >
            {{ t("blockstream.backup.verify") }}
          </BlockstreamButton>
        </form>
      </template>

      <div
        v-else
        class="flex flex-1 flex-col items-center justify-center gap-4 text-center"
        role="status"
      >
        <span class="grid size-20 place-items-center rounded-full bg-[#032E15]">
          <BlockstreamIcon name="checkCircle" class="size-11 text-[#05DF72]" />
        </span>
        <p class="text-[22px] font-bold">
          {{ t("blockstream.backup.doneTitle") }}
        </p>
        <p class="max-w-[20rem] text-[14px] leading-relaxed text-white/65">
          {{ t("blockstream.backup.doneBody") }}
        </p>
        <BlockstreamButton class="mt-4" block @click="app.pop()">
          {{ t("blockstream.common.done") }}
        </BlockstreamButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { quizPositions, quizRounds } from "~/utils/blockstream";
import type { QuizRound } from "~/utils/blockstream";

/**
 * Backing up the recovery phrase: tips, the PIN, the words six at a time
 * (all at once on the computer), then a check of four of them.
 */
const { t } = useI18n();
const app = useBlockstream();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");

const TIPS = [
  { icon: "pencil", key: "paper" },
  { icon: "eyeSlash", key: "private" },
  { icon: "lock", key: "offline" },
] as const;

type Step = "intro" | "pin" | "words" | "check" | "done";
const step = ref<Step>("intro");
const pin = ref("");
const error = ref("");
const busy = ref(false);
/** The phrase, only while this screen is open. */
const words = ref<string[]>([]);
const page = ref(0);
const rounds = ref<QuizRound[]>([]);
const round = ref(0);
const positions = ref<number[]>([]);
const typed = ref<string[]>([]);

const PER_PAGE = 6;
const pages = computed(() =>
  desktop.value ? 1 : Math.max(1, Math.ceil(words.value.length / PER_PAGE))
);
const pageStart = computed(() => (desktop.value ? 0 : page.value * PER_PAGE));
const shownWords = computed(() =>
  desktop.value
    ? words.value
    : words.value.slice(pageStart.value, pageStart.value + PER_PAGE)
);

const title = computed(() => {
  if (step.value === "intro") {
    return t("blockstream.backup.introTitle");
  }
  if (step.value === "check") {
    return t("blockstream.backup.checkTitle");
  }
  return t("blockstream.backup.title");
});

async function unlock(value: string) {
  busy.value = true;
  error.value = "";
  const seed = await app.checkPin(value);
  busy.value = false;
  pin.value = "";
  if (!seed) {
    error.value = t("blockstream.backup.wrongPin");
    return;
  }
  words.value = seed.mnemonic.split(" ");
  page.value = 0;
  step.value = "words";
}

function startCheck() {
  error.value = "";
  rounds.value = quizRounds(words.value);
  round.value = 0;
  positions.value = quizPositions(words.value.length);
  typed.value = positions.value.map(() => "");
  step.value = "check";
}

function nextPage() {
  if (page.value < pages.value - 1) {
    page.value += 1;
    return;
  }
  startCheck();
}

function passed() {
  const stored = app.wallet.value;
  if (stored) {
    stored.backedUp = true;
  }
  words.value = [];
  step.value = "done";
}

/** A wrong word sends the person back to the phrase. */
function failed() {
  page.value = 0;
  step.value = "words";
  app.toast("blockstream.backup.wrongWord");
}

function answer(choice: string) {
  const current = rounds.value[round.value];
  if (!current || words.value[current.position] !== choice) {
    failed();
    return;
  }
  if (round.value < rounds.value.length - 1) {
    round.value += 1;
    return;
  }
  passed();
}

function checkTyped() {
  const right = positions.value.every(
    (position, index) =>
      (typed.value[index] ?? "").trim().toLowerCase() === words.value[position]
  );
  if (right) {
    passed();
  } else {
    failed();
  }
}

function back() {
  error.value = "";
  if (step.value === "pin") {
    step.value = "intro";
  } else if (step.value === "words" && page.value > 0) {
    page.value -= 1;
  } else if (step.value === "check") {
    page.value = 0;
    step.value = "words";
  } else {
    words.value = [];
    step.value = "intro";
  }
}

onBeforeUnmount(() => {
  words.value = [];
});
</script>
