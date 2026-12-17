<template>
  <button
    type="button"
    class="ml-1.5 inline-grid size-6 shrink-0 place-items-center rounded-[3px] text-[#6b6b6b] hover:bg-black/6 hover:text-(--sp-text) focus-visible:ring-2 focus-visible:ring-(--sp-focus) focus-visible:outline-none disabled:opacity-40"
    :aria-label="copied ? 'Copied' : label"
    :title="copied ? 'Copied' : label"
    :disabled="!text"
    @click="copy"
  >
    <SparrowIcon :name="copied ? 'check' : 'copy'" class="text-[12px]" />
  </button>
</template>

<script setup lang="ts">
const props = defineProps<{ text: string; label: string }>();

const copied = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

async function copy() {
  try {
    await navigator.clipboard.writeText(props.text);
    copied.value = true;
    clearTimeout(timer);
    timer = setTimeout(() => {
      copied.value = false;
    }, 1500);
  } catch {
    // The clipboard can be refused; the text stays selectable.
  }
}

onBeforeUnmount(() => clearTimeout(timer));
</script>
