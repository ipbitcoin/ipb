<template>
  <div
    ref="root"
    tabindex="0"
    data-autofocus
    class="flex flex-col items-center gap-6 rounded-xl outline-hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#4FD1FF] focus-visible:outline-solid"
    role="group"
    :aria-label="label"
    :aria-describedby="statusId"
    @keydown="onKey"
  >
    <div class="flex gap-3" aria-hidden="true">
      <template v-if="desktop">
        <span
          v-for="index in LENGTH"
          :key="index"
          class="grid size-11 place-items-center rounded-lg border text-[20px] transition-colors duration-100"
          :class="
            index - 1 === pin.length && !busy
              ? 'border-[#00BCFF] bg-[#181818]'
              : 'border-[#404040] bg-[#181818]'
          "
        >
          <span
            v-if="index <= pin.length"
            class="size-2.5 rounded-full bg-white"
          />
        </span>
      </template>
      <template v-else>
        <span
          v-for="index in LENGTH"
          :key="index"
          class="size-3.5 rounded-full border-2 transition-colors duration-100"
          :class="
            index <= pin.length
              ? 'border-white bg-white'
              : 'border-white/40 bg-transparent'
          "
        />
      </template>
    </div>
    <p :id="statusId" class="sr-only" role="status">
      {{ t("blockstream.pin.entered", { count: pin.length, total: LENGTH }) }}
    </p>
    <p
      class="min-h-5 text-center text-[14px] font-medium text-[#FF6467]"
      role="alert"
    >
      {{ error }}
    </p>
    <div
      class="grid w-full grid-cols-3"
      :class="desktop ? 'max-w-[300px] gap-2' : 'max-w-[320px] gap-y-2'"
    >
      <button
        v-for="digit in order.slice(0, 9)"
        :key="`digit-${digit}`"
        type="button"
        tabindex="-1"
        class="h-16 cursor-pointer rounded-xl text-[28px] font-medium tabular-nums transition-colors duration-100 hover:bg-white/8 active:bg-white/12 disabled:opacity-40"
        :class="
          desktop && 'h-14 border border-[#262626] bg-[#181818] text-[22px]'
        "
        :disabled="busy"
        @click="add(digit)"
      >
        {{ digit }}
      </button>
      <button
        type="button"
        tabindex="-1"
        class="grid h-16 cursor-pointer place-items-center rounded-xl text-white/85 transition-colors duration-100 hover:bg-white/8 disabled:opacity-40"
        :class="desktop && 'h-14'"
        :aria-label="
          desktop ? t('blockstream.pin.delete') : t('blockstream.pin.shuffle')
        "
        :disabled="busy"
        @click="desktop ? remove() : shuffle()"
      >
        <BlockstreamIcon
          :name="desktop ? 'backspace' : 'shuffle'"
          class="size-7"
        />
      </button>
      <button
        type="button"
        tabindex="-1"
        class="h-16 cursor-pointer rounded-xl text-[28px] font-medium tabular-nums transition-colors duration-100 hover:bg-white/8 active:bg-white/12 disabled:opacity-40"
        :class="
          desktop && 'h-14 border border-[#262626] bg-[#181818] text-[22px]'
        "
        :disabled="busy"
        @click="add(order[9] ?? 0)"
      >
        {{ order[9] }}
      </button>
      <button
        type="button"
        tabindex="-1"
        class="grid h-16 cursor-pointer place-items-center rounded-xl text-white/85 transition-colors duration-100 hover:bg-white/8 disabled:opacity-40"
        :class="desktop && 'h-14 text-[14px] font-semibold'"
        :aria-label="
          desktop ? t('blockstream.pin.clear') : t('blockstream.pin.delete')
        "
        :disabled="busy"
        @click="desktop ? (pin = '') : remove()"
      >
        <span v-if="desktop">{{ t("blockstream.pin.clear") }}</span>
        <BlockstreamIcon v-else name="backspace" class="size-7" />
      </button>
    </div>
    <p class="text-center text-[12px] text-white/50">
      {{ t("blockstream.pin.keyboard") }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { shuffled } from "~/utils/random";

/**
 * Six digits: dots and a keypad with shuffle on the phone, boxes and a
 * keypad on the computer. Both also take the keyboard once focused.
 */
const props = withDefaults(
  defineProps<{ label: string; error?: string; busy?: boolean }>(),
  { busy: false, error: "" }
);
const pin = defineModel<string>({ required: true });
const emit = defineEmits<{ complete: [pin: string] }>();
const { t } = useI18n();
const layout = useBlockstreamLayout();
const desktop = computed(() => layout.value === "desktop");
const root = useTemplateRef("root");
const statusId = useId();

const LENGTH = 6;
const order = ref([1, 2, 3, 4, 5, 6, 7, 8, 9, 0]);

function add(digit: number) {
  if (props.busy || pin.value.length >= LENGTH) {
    return;
  }
  // The model updates on the parent's next render: count the new value.
  const next = `${pin.value}${digit}`;
  pin.value = next;
  if (next.length === LENGTH) {
    emit("complete", next);
  }
}

function remove() {
  pin.value = pin.value.slice(0, -1);
}

/** Moves the digits around, so nobody learns the PIN from finger marks. */
function shuffle() {
  order.value = shuffled(order.value);
}

function onKey(event: KeyboardEvent) {
  if (/^\d$/.test(event.key)) {
    event.preventDefault();
    add(Number(event.key));
  } else if (event.key === "Backspace") {
    event.preventDefault();
    remove();
  } else if (event.key === "Escape" && pin.value) {
    event.preventDefault();
    event.stopPropagation();
    pin.value = "";
  }
}

function focus() {
  root.value?.focus({ preventScroll: true });
}

onMounted(focus);
defineExpose({ focus });
</script>
