<template>
  <SparrowDialog
    :title="`Wallet Password${wallet ? ` - ${wallet}` : ''}`"
    :header="
      mode === 'new'
        ? 'Add a password to the wallet?\nLeave empty for no password:'
        : 'Enter the wallet password:'
    "
    :width="440"
    @close="dialogs.password.close(null)"
  >
    <template #graphic>
      <SparrowIcon name="lock" class="text-[30px] text-[#5e6066]" />
    </template>
    <form
      :id="formId"
      class="flex flex-col gap-2.5 px-5 py-4"
      @submit.prevent="submit"
    >
      <div class="flex items-center gap-1">
        <label :for="`${formId}-password`" class="sr-only">Password</label>
        <input
          :id="`${formId}-password`"
          v-model="password"
          :type="visible ? 'text' : 'password'"
          class="sp-input flex-1"
          placeholder="Password"
          autocomplete="off"
        />
        <button
          type="button"
          class="sp-btn px-2"
          :aria-pressed="visible"
          :aria-label="visible ? 'Hide password' : 'Show password'"
          @click="visible = !visible"
        >
          <SparrowIcon name="eye" class="text-[12px]" />
        </button>
      </div>
      <template v-if="mode === 'new'">
        <label :for="`${formId}-confirm`" class="sr-only">
          Password Confirmation
        </label>
        <input
          :id="`${formId}-confirm`"
          v-model="confirmation"
          :type="visible ? 'text' : 'password'"
          class="sp-input"
          placeholder="Password Confirmation"
          autocomplete="off"
          :aria-invalid="mismatch ? 'true' : undefined"
          :aria-describedby="mismatch ? `${formId}-error` : undefined"
        />
        <p
          v-if="mismatch"
          :id="`${formId}-error`"
          class="text-[12px] text-(--sp-red)"
        >
          Password confirmation does not match
        </p>
        <p class="text-[12px] leading-snug text-[#6b6b6b]" :lang="locale">
          {{ t("sparrow.passwordHint") }}
        </p>
      </template>
    </form>
    <template #buttons>
      <button
        type="button"
        class="sp-btn"
        @click="dialogs.password.close(null)"
      >
        Cancel
      </button>
      <button
        type="submit"
        :form="formId"
        class="sp-btn sp-btn-default min-w-24"
        :disabled="!ready"
      >
        {{ action }}
      </button>
    </template>
  </SparrowDialog>
</template>

<script setup lang="ts">
import type { PasswordMode } from "~/composables/useSparrow";

const props = defineProps<{ mode: PasswordMode; wallet: string }>();
const { t, locale } = useI18n();
const { dialogs } = useSparrow();
const formId = useId();
const password = ref("");
const confirmation = ref("");
const visible = ref(false);

const mismatch = computed(
  () =>
    props.mode === "new" &&
    confirmation.value.length > 0 &&
    confirmation.value !== password.value
);

const ready = computed(() =>
  props.mode === "new"
    ? password.value === confirmation.value
    : password.value.length > 0
);

const action = computed(() => {
  if (props.mode === "new") {
    return password.value ? "Set Password" : "No Password";
  }
  return "Unlock";
});

function submit() {
  if (ready.value) {
    dialogs.password.close(password.value);
  }
}
</script>
