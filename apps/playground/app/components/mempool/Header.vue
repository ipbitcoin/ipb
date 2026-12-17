<template>
  <header class="border-b border-(--mp-line) bg-(--mp-header)">
    <div
      class="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2.5 px-3 py-2.5 @lg:px-5 @3xl:flex-nowrap @3xl:gap-x-5"
    >
      <div class="flex min-w-0 items-center gap-2.5">
        <MempoolLink to="/" class="shrink-0 rounded-sm text-(--mp-text)">
          <MempoolLogo class="h-8 w-auto @lg:h-9" />
          <span class="sr-only">mempool</span>
        </MempoolLink>
        <span
          class="inline-flex items-center gap-1.5 rounded-md bg-[#6b3fd1] px-2 py-1 text-xs leading-none font-semibold text-white"
        >
          <svg
            class="size-3"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
            <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
          </svg>
          {{ t("mp.network") }}
        </span>
      </div>

      <nav :aria-label="t('mp.nav.label')" class="ml-auto @3xl:ml-0">
        <ul class="flex items-center gap-1">
          <li v-for="item in items" :key="item.to">
            <MempoolLink
              :to="item.to"
              :title="item.label"
              :aria-current="item.active ? 'page' : undefined"
              :class="[
                'flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors duration-150',
                item.active
                  ? 'bg-white/10 text-(--mp-text)'
                  : 'text-(--mp-muted) hover:bg-white/5 hover:text-(--mp-text)',
              ]"
            >
              <svg
                class="size-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path :d="item.icon" />
              </svg>
              <span class="sr-only @md:not-sr-only">{{ item.label }}</span>
            </MempoolLink>
          </li>
        </ul>
      </nav>

      <form
        role="search"
        class="relative w-full @3xl:ml-auto @3xl:w-[22rem]"
        @submit.prevent="search"
      >
        <label :for="`${id}-search`" class="sr-only">{{
          t("mp.search.label")
        }}</label>
        <div
          class="flex items-center rounded-md border border-(--mp-line) bg-(--mp-bg) focus-within:border-(--mp-link)"
        >
          <input
            :id="`${id}-search`"
            v-model="query"
            type="search"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            :placeholder="t('mp.search.placeholder')"
            class="min-w-0 flex-1 rounded-l-md bg-transparent px-3 py-2 text-sm text-(--mp-text) placeholder:text-(--mp-muted)"
            :aria-describedby="message ? `${id}-message` : undefined"
            @input="message = ''"
          />
          <button
            type="submit"
            class="flex size-9 shrink-0 items-center justify-center rounded-r-md text-(--mp-muted) transition-colors duration-150 hover:text-(--mp-text) disabled:opacity-60"
            :aria-label="t('mp.search.submit')"
            :disabled="searching"
          >
            <svg
              class="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.25"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
          </button>
        </div>
        <p
          :id="`${id}-message`"
          class="absolute top-full left-0 z-10 mt-1 text-xs text-(--mp-red)"
          aria-live="polite"
        >
          {{ message }}
        </p>
      </form>
    </div>
  </header>
</template>

<script setup lang="ts">
import { api } from "@ipb/playground-backend/api";

const props = defineProps<{ view: string }>();

const { t } = useI18n();
const id = useId();
const { $convex } = useNuxtApp();
const navigate = inject<(path: string) => void>("mempool:navigate", () => {});

const items = computed(() => [
  {
    active: props.view === "home",
    icon: "M4 13a8 8 0 1 1 16 0M12 13l4-4M3 17h18",
    label: t("mp.nav.dashboard"),
    to: "/",
  },
  {
    active: props.view === "blocks" || props.view === "block",
    icon: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10",
    label: t("mp.nav.blocks"),
    to: "/blocks",
  },
]);

const query = ref("");
const searching = ref(false);
const message = ref("");

async function search() {
  const q = query.value.trim();
  if (q === "" || searching.value) {
    return;
  }
  searching.value = true;
  message.value = "";
  try {
    const found = await $convex.query(api.explorer.resolve, { q });
    if (!found) {
      message.value = t("mp.search.none");
      return;
    }
    query.value = "";
    if (found.kind === "block") {
      navigate(`/block/${found.height}`);
    } else if (found.kind === "tx") {
      navigate(`/tx/${found.txid}`);
    } else {
      navigate(`/address/${found.address}`);
    }
  } catch {
    message.value = t("mp.search.error");
  } finally {
    searching.value = false;
  }
}
</script>
