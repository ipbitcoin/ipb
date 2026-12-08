<template>
  <div class="relative isolate min-h-full overflow-clip bg-white">
    <!-- A hairline ledger grid fading out from the top, as on the main site. -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] bg-[linear-gradient(to_right,oklch(0_0_0/0.05)_1px,transparent_1px),linear-gradient(to_bottom,oklch(0_0_0/0.05)_1px,transparent_1px)] bg-size-[44px_44px] bg-position-[center_top] mask-[radial-gradient(ellipse_65%_80%_at_50%_0%,black,transparent_78%)]"
    />
    <!-- Warm light behind the mark. -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute top-0 left-1/2 -z-10 size-80 -translate-x-1/2 -translate-y-1/3 rounded-full bg-[radial-gradient(closest-side,oklch(0.82_0.15_70/0.22),transparent)]"
    />

    <main class="mx-auto flex w-full max-w-[30rem] flex-col px-5 pt-14 pb-12">
      <header class="flex flex-col items-center text-center">
        <div
          :class="enter"
          :style="delay(0)"
          class="grid size-[4.5rem] place-items-center rounded-[1.25rem] bg-white shadow-[0_0_0_1px_oklch(0_0_0/0.06),0_2px_4px_-1px_oklch(0_0_0/0.06),0_12px_24px_-8px_oklch(0.6_0.12_60/0.25)]"
        >
          <svg
            viewBox="33.5 33.5 79 129.3"
            class="h-9 w-auto"
            aria-hidden="true"
          >
            <path
              d="M68.085 33.5352C87.1499 33.5352 102.605 48.9907 102.605 68.0557C102.605 79.2526 97.2729 89.2026 89.0107 95.5098C102.65 100.121 112.468 113.024 112.468 128.22C112.468 147.285 97.013 162.74 77.9482 162.74H56.249V95.6719H33.5352V33.5352H68.085Z"
              fill="#F29500"
            />
          </svg>
        </div>

        <!-- The headline is the page's name: it doesn't wait for the mark. -->
        <h1
          :class="enter"
          :style="delay(0)"
          class="mt-5 text-[1.75rem]/8 font-normal tracking-[-0.035em] text-balance text-neutral-950"
        >
          Instituto Português de Bitcoin
        </h1>
        <p
          :class="enter"
          :style="delay(1)"
          class="mt-2 max-w-[19rem] text-[15px]/[1.45] text-pretty text-neutral-600"
        >
          Investigação, educação e política pública sobre Bitcoin em Portugal.
        </p>

        <nav
          v-if="socials.length > 0"
          aria-label="Redes sociais"
          :class="enter"
          :style="delay(2)"
          class="mt-6"
        >
          <ul class="flex flex-wrap justify-center gap-2">
            <li v-for="link in socials" :key="link.id">
              <a
                :href="link.href"
                :target="target"
                :aria-label="link.title"
                :title="link.title"
                class="grid size-11 place-items-center rounded-full bg-white text-neutral-800 shadow-border transition-[box-shadow,color,scale] duration-150 ease-out [-webkit-tap-highlight-color:transparent] hover:text-neutral-950 hover:shadow-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-safe:active:scale-[0.94]"
              >
                <LinksIcon :name="link.icon" class="size-[1.125rem]" />
              </a>
            </li>
          </ul>
        </nav>
      </header>

      <ul v-if="featured.length > 0" class="mt-9 flex flex-col gap-3">
        <li
          v-for="(link, index) in featured"
          :key="link.id"
          :class="enter"
          :style="delay(3 + index)"
        >
          <LinksFeatured :link="link" :target="target" :eager="index === 0" />
        </li>
      </ul>

      <ul
        v-if="rows.length > 0"
        class="flex flex-col gap-3"
        :class="featured.length > 0 ? 'mt-3' : 'mt-9'"
      >
        <li
          v-for="(link, index) in rows"
          :key="link.id"
          :class="enter"
          :style="delay(3 + featured.length + index)"
        >
          <LinksRow :link="link" :target="target" />
        </li>
      </ul>

      <p
        v-if="featured.length === 0 && rows.length === 0"
        class="mt-9 rounded-2xl bg-neutral-950/[0.03] px-4 py-8 text-center text-sm text-neutral-500"
      >
        <slot name="empty">Sem links publicados.</slot>
      </p>
    </main>

    <footer
      class="mx-auto flex w-full max-w-[30rem] flex-col items-center gap-1 px-5 pt-2 pb-10 text-center"
      :class="enter"
      :style="delay(4 + featured.length + rows.length)"
    >
      <a
        href="https://institutobitcoin.pt"
        :target="target"
        class="group/site inline-flex items-center gap-1.5 rounded-full px-3 py-2.5 font-mono text-[11px]/none font-medium tracking-[0.12em] text-neutral-500 uppercase transition-colors duration-150 ease-out hover:text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        institutobitcoin.pt
        <IconArrow
          class="size-3 -rotate-45 transition-[translate] duration-150 ease-out motion-safe:group-hover/site:translate-x-px motion-safe:group-hover/site:-translate-y-px"
        />
      </a>
      <p class="text-xs text-neutral-500">
        © {{ year }} Instituto Português de Bitcoin
      </p>
    </footer>
  </div>
</template>

<script setup lang="ts">
import type { LinkView } from "../../types/links";

const props = withDefaults(
  defineProps<{
    links: LinkView[];
    /** `_blank` in the admin's preview, so a click never leaves the admin. */
    target?: string;
    /** Staggered entrance; off in the preview, which redraws on every edit. */
    animated?: boolean;
  }>(),
  { animated: true, target: undefined }
);

const socials = computed(() => props.links.filter((l) => l.kind === "social"));
const featured = computed(() =>
  props.links.filter((l) => l.kind === "featured")
);
const rows = computed(() => props.links.filter((l) => l.kind === "link"));

const year = new Date().getFullYear();

const enter = computed(() => (props.animated ? "animate-fade-up" : ""));

/**
 * Each piece follows the one above it. The cascade stops after a few steps,
 * so a long list is never kept waiting.
 */
function delay(step: number) {
  return props.animated
    ? { animationDelay: `${Math.min(step, 6) * 40}ms` }
    : undefined;
}
</script>
