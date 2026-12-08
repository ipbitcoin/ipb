<template>
  <a
    :href="link.href"
    :target="target"
    class="group/link relative flex min-h-16 items-center gap-3.5 rounded-2xl bg-white p-2.5 pr-4 shadow-border transition-[box-shadow,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:shadow-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-safe:active:scale-[0.985]"
  >
    <span
      class="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-neutral-950/[0.035] text-neutral-900 outline -outline-offset-1 outline-black/5"
    >
      <img
        v-if="link.image"
        :src="link.image.src"
        :srcset="link.image.srcset"
        :sizes="link.image.sizes"
        alt=""
        width="44"
        height="44"
        loading="lazy"
        decoding="async"
        class="size-full object-cover"
      />
      <LinksIcon v-else :name="link.icon" class="size-5" />
    </span>

    <span class="flex min-w-0 flex-1 flex-col gap-0.5">
      <span
        class="line-clamp-2 text-[15px]/5 font-medium tracking-[-0.011em] text-pretty wrap-break-word text-neutral-950"
      >
        {{ link.title }}
      </span>
      <span
        v-if="link.subtitle"
        class="line-clamp-2 text-[13px]/4.5 text-pretty wrap-break-word text-neutral-500"
      >
        {{ link.subtitle }}
      </span>
    </span>

    <IconArrow
      class="size-4 shrink-0 -rotate-45 text-neutral-300 transition-[translate,color] duration-150 ease-out group-hover/link:text-neutral-950 motion-safe:group-hover/link:translate-x-0.5 motion-safe:group-hover/link:-translate-y-0.5"
    />
  </a>
</template>

<script setup lang="ts">
import type { LinkView } from "../../types/links";

defineProps<{ link: LinkView; target?: string }>();
</script>
