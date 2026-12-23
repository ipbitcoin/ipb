<template>
  <!-- An amount typed in place, as large as the text around it. -->
  <label
    class="inline-flex max-w-full items-center font-bold [word-spacing:0.08em]"
  >
    <span class="sr-only">{{ label }}</span>
    <span v-if="sign && model" aria-hidden="true">{{ sign }}</span>
    <span v-if="leads" aria-hidden="true" :class="tone">€</span>
    <span class="relative inline-grid min-w-0">
      <span
        aria-hidden="true"
        class="invisible col-start-1 row-start-1 whitespace-pre"
        >{{ model || "0" }}</span
      >
      <input
        ref="field"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        size="1"
        placeholder="0"
        class="col-start-1 row-start-1 w-0 min-w-full bg-transparent text-right caret-bv-link outline-none placeholder:text-white/55"
        :value="model"
        :aria-invalid="invalid ? 'true' : undefined"
        :aria-describedby="describedby"
        @input="type"
      />
    </span>
    <span v-if="!leads && !bare" aria-hidden="true" :class="tone"
      >&nbsp;{{ unit === "eur" ? "€" : "BTC" }}</span
    >
  </label>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    unit: "eur" | "btc";
    label: string;
    sign?: "-" | "+" | "";
    /** Leaves out the unit, where it is already named. */
    bare?: boolean;
    invalid?: boolean;
    describedby?: string;
  }>(),
  { bare: false, describedby: undefined, invalid: false, sign: "" }
);
const model = defineModel<string>({ required: true });
const { locale } = useI18n();
const field = useTemplateRef<HTMLInputElement>("field");

/** English puts the euro sign first. */
const leads = computed(() => props.unit === "eur" && locale.value === "en");
const tone = computed(() => (model.value ? "" : "text-white/55"));

const PATTERNS = {
  btc: /^\d{0,3}(?:[.,]\d{0,8})?$/,
  eur: /^\d{0,7}(?:[.,]\d{0,2})?$/,
};

/** Takes what could still become an amount, and undoes the rest. */
function type(event: Event) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) {
    return;
  }
  const group = locale.value === "en" ? "," : ".";
  const amount = plainAmount(input.value, props.unit, group);
  if (PATTERNS[props.unit].test(amount)) {
    model.value = amount;
  }
  // Setting it moves the caret, so only when it changes something.
  if (input.value !== model.value) {
    input.value = model.value;
  }
}

defineExpose({ focus: () => field.value?.focus({ preventScroll: true }) });
</script>
