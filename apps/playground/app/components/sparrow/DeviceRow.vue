<template>
  <!-- Sparrow's device row: model, name and status, actions on the right,
       and a body that a link (or an error) opens. -->
  <section
    class="border-b border-[#d9d9d9] bg-white"
    :class="disabled && 'text-[#8c8c8c]'"
    :aria-labelledby="titleId"
  >
    <div class="flex items-center gap-3 py-2 pr-4 pl-2.5">
      <img
        :src="image"
        alt=""
        class="size-[50px] shrink-0"
        :class="disabled && 'opacity-45 grayscale'"
      />
      <div class="min-w-0 flex-1">
        <h3 :id="titleId" class="text-[13px] font-semibold">{{ title }}</h3>
        <p class="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px]">
          <span
            :class="error ? 'text-(--sp-red)' : 'text-[#767676]'"
            role="status"
            >{{ status }}</span
          >
          <button
            v-if="link"
            type="button"
            class="text-(--sp-link) hover:underline focus-visible:underline focus-visible:outline-none"
            :aria-expanded="open"
            :aria-controls="bodyId"
            @click="open = !open"
          >
            {{ linkText }}
          </button>
        </p>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <slot name="actions" />
      </div>
    </div>
    <div
      v-if="open && $slots.default"
      :id="bodyId"
      class="border-t border-[#ececec] bg-(--sp-bg) px-[70px] py-3 text-[12px] leading-relaxed"
    >
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    image: string;
    title: string;
    status: string;
    error?: boolean;
    /** The link that opens the body: "Details..." or "Show derivation...". */
    link?: string;
    disabled?: boolean;
  }>(),
  { disabled: false, error: false, link: "" }
);
const open = defineModel<boolean>("open", { default: false });
const titleId = useId();
const bodyId = useId();

/** "Show ..." reads "Hide ..." while the body is open, as in Sparrow. */
const linkText = computed(() =>
  open.value && props.link.startsWith("Show")
    ? props.link.replace("Show", "Hide")
    : props.link
);
</script>
