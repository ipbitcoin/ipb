<template>
  <!-- Sparrow's notification popups, in the window's corner. -->
  <ol
    class="pointer-events-none absolute right-3 bottom-12 z-30 flex w-72 flex-col gap-2"
    aria-live="polite"
  >
    <li
      v-for="notice in sparrow.notices.value"
      :key="notice.id"
      class="flex items-start gap-3 rounded-md bg-[#3c3f41]/95 px-3.5 py-3 text-white shadow-[0_6px_20px_rgb(0_0_0/0.35)]"
    >
      <img
        src="/sparrow/sparrow-small.png"
        alt=""
        class="mt-0.5 size-5 invert"
        draggable="false"
      />
      <div class="min-w-0">
        <p class="font-semibold">{{ notice.title }}</p>
        <p class="mt-0.5 text-[12px] text-white/85">{{ notice.text }}</p>
      </div>
    </li>
  </ol>
</template>

<script setup lang="ts">
const sparrow = useSparrow();
</script>
