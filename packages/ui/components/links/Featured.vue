<template>
  <a
    :href="link.href"
    :target="target"
    class="group/link flex flex-col overflow-hidden rounded-[20px] bg-white shadow-border transition-[box-shadow,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:shadow-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-safe:active:scale-[0.99]"
  >
    <!-- The share-card ratio: covers made for social posts fit unchanged. -->
    <span
      v-if="link.image"
      class="relative block aspect-[1.91/1] overflow-hidden bg-neutral-100"
    >
      <img
        :src="link.image.src"
        :srcset="link.image.srcset"
        :sizes="link.image.sizes"
        alt=""
        width="960"
        height="503"
        :loading="eager ? 'eager' : 'lazy'"
        :fetchpriority="eager ? 'high' : undefined"
        decoding="async"
        class="size-full object-cover transition-[scale] duration-500 ease-out motion-safe:group-hover/link:scale-[1.02]"
      />
      <!-- A hairline where the photo meets the card, so light covers keep an edge. -->
      <span
        aria-hidden="true"
        class="absolute inset-x-0 bottom-0 h-px bg-black/6"
      />
    </span>

    <span
      class="flex items-end gap-4"
      :class="link.image ? 'p-4 pt-3.5' : 'p-5'"
    >
      <span class="flex min-w-0 flex-1 flex-col gap-1.5">
        <span
          class="flex items-center gap-2.5 font-mono text-[11px]/none font-medium tracking-[0.12em] text-neutral-500 uppercase"
        >
          <span aria-hidden="true" class="size-1.5 bg-brand" />
          Destaque
        </span>
        <span
          class="line-clamp-3 font-semibold text-pretty wrap-break-word text-neutral-950"
          :class="
            link.image
              ? 'text-[17px]/6 tracking-[-0.017em]'
              : 'text-xl/7 tracking-[-0.025em]'
          "
        >
          {{ link.title }}
        </span>
        <span
          v-if="link.subtitle"
          class="line-clamp-2 text-sm/5 text-pretty wrap-break-word text-neutral-600"
        >
          {{ link.subtitle }}
        </span>
      </span>

      <span
        aria-hidden="true"
        class="grid size-9 shrink-0 place-items-center rounded-full bg-neutral-950 text-white shadow-button-dark transition-[background-color] duration-150 ease-out group-hover/link:bg-neutral-800"
      >
        <IconArrow
          class="size-4 -rotate-45 transition-[translate] duration-150 ease-out motion-safe:group-hover/link:translate-x-px motion-safe:group-hover/link:-translate-y-px"
        />
      </span>
    </span>
  </a>
</template>

<script setup lang="ts">
import type { LinkView } from "../../types/links";

defineProps<{
  link: LinkView;
  target?: string;
  /** The first cover is above the fold: fetch it before anything else. */
  eager?: boolean;
}>();
</script>
