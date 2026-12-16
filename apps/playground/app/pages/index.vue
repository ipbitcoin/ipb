<template>
  <div class="min-h-dvh bg-white font-brand text-neutral-950">
    <header
      class="sticky top-0 z-20 border-b border-black/6 bg-white/85 backdrop-blur-md"
    >
      <div class="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5">
        <NuxtLink
          :to="localePath('/')"
          class="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
        >
          <PlayLogo />
          <span class="sr-only">{{ t("shell.home") }}</span>
        </NuxtLink>
        <PlayLanguage class="ml-auto" />
        <UiButton
          :to="localePath('/play')"
          size="sm"
          class="hidden sm:inline-flex"
          >{{ t("landing.open") }}</UiButton
        >
      </div>
    </header>

    <main>
      <section
        class="ledger-grid relative overflow-hidden border-b border-black/6"
      >
        <div
          class="pointer-events-none absolute inset-0 bg-linear-to-b from-transparent via-white/40 to-white"
          aria-hidden="true"
        />
        <div
          class="relative mx-auto grid max-w-6xl gap-12 px-5 pt-16 pb-20 sm:pt-24 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:pb-28"
        >
          <div class="motion-safe:animate-fade-up">
            <p class="eyebrow">{{ t("landing.eyebrow") }}</p>
            <h1
              class="mt-5 text-[40px] leading-[1.04] font-semibold tracking-[-0.035em] text-balance sm:text-[56px]"
            >
              {{ t("landing.title") }}
            </h1>
            <p
              class="mt-5 max-w-xl text-[17px] leading-relaxed text-pretty text-neutral-600"
            >
              {{ t("landing.lead") }}
            </p>
            <div class="mt-8 flex flex-wrap items-center gap-3">
              <UiButton
                :to="localePath('/play')"
                variant="brand"
                size="lg"
                arrow
                >{{ t("landing.open") }}</UiButton
              >
              <UiButton href="#how" variant="outline" size="lg">{{
                t("landing.how")
              }}</UiButton>
            </div>
            <div class="mt-8 flex min-h-5 items-center gap-3">
              <span
                class="font-mono text-[11px] tracking-[0.12em] text-neutral-400 uppercase"
                >{{ t("landing.live") }}</span
              >
              <ClientOnly>
                <PlayNetworkStatus compact />
              </ClientOnly>
            </div>
          </div>

          <ul
            class="grid grid-cols-2 gap-3 motion-safe:animate-fade-up motion-safe:[animation-delay:120ms]"
            :aria-label="t('landing.appsEyebrow')"
          >
            <li
              v-for="(app, index) in APP_IDS"
              :key="app"
              :class="index % 2 === 1 ? 'translate-y-6' : ''"
            >
              <NuxtLink
                :to="localePath(`/play/${app}`)"
                class="group flex h-full flex-col gap-4 rounded-2xl bg-white p-4 shadow-border transition-[box-shadow,translate] duration-200 ease-out hover:shadow-border-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-safe:hover:-translate-y-0.5"
              >
                <PlayAppIcon
                  :app="app"
                  class="size-12 shadow-[0_0_0_1px_oklch(0_0_0/0.08),0_4px_10px_-4px_oklch(0_0_0/0.3)]"
                />
                <span>
                  <span
                    class="block text-[15px] font-semibold tracking-[-0.01em]"
                    >{{ t(`apps.${app}.name`) }}</span
                  >
                  <span
                    class="mt-1 block text-[13px] leading-snug text-pretty text-neutral-600"
                    >{{ t(`apps.${app}.description`) }}</span
                  >
                </span>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </section>

      <section
        id="how"
        class="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 sm:py-24"
      >
        <p class="eyebrow">{{ t("landing.stepsEyebrow") }}</p>
        <h2
          class="mt-4 max-w-2xl text-[30px] leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-[36px]"
        >
          {{ t("landing.stepsTitle") }}
        </h2>
        <ol
          class="mt-10 grid gap-px overflow-hidden rounded-2xl bg-black/8 shadow-border sm:grid-cols-2 lg:grid-cols-4"
        >
          <li
            v-for="(step, index) in STEPS"
            :key="step.key"
            class="flex flex-col gap-4 bg-white p-6"
          >
            <div class="flex items-center justify-between">
              <span
                class="font-mono text-[12px] font-medium text-neutral-400 tabular-nums"
                >0{{ index + 1 }}</span
              >
              <PlayAppIcon :app="step.app" class="size-8" />
            </div>
            <div>
              <h3 class="text-[16px] font-semibold tracking-[-0.01em]">
                {{ t(`landing.steps.${step.key}.title`) }}
              </h3>
              <p
                class="mt-1.5 text-[14px] leading-relaxed text-pretty text-neutral-600"
              >
                {{ t(`landing.steps.${step.key}.body`) }}
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section class="border-y border-black/6 bg-neutral-50">
        <div
          class="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:py-24 lg:grid-cols-2"
        >
          <div>
            <p class="eyebrow">{{ t("landing.realEyebrow") }}</p>
            <h2
              class="mt-4 text-[30px] leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-[36px]"
            >
              {{ t("landing.realTitle") }}
            </h2>
            <ul class="mt-8 flex flex-col gap-3">
              <li
                v-for="key in REAL"
                :key="key"
                class="flex gap-3 text-[15px] leading-relaxed text-neutral-700"
              >
                <IconCheck class="mt-1 size-4 shrink-0 text-brand" />
                {{ t(`landing.real.${key}`) }}
              </li>
            </ul>
          </div>
          <div class="flex flex-col gap-4 lg:pt-16">
            <div class="rounded-2xl bg-white p-6 shadow-border">
              <h3 class="text-[16px] font-semibold tracking-[-0.01em]">
                {{ t("landing.notReal.title") }}
              </h3>
              <ul class="mt-4 flex flex-col gap-3">
                <li
                  v-for="key in NOT_REAL"
                  :key="key"
                  class="flex gap-3 text-[14px] leading-relaxed text-neutral-600"
                >
                  <IconClose class="mt-1 size-3.5 shrink-0 text-neutral-400" />
                  {{ t(`landing.notReal.${key}`) }}
                </li>
              </ul>
            </div>
            <p
              class="rounded-2xl bg-neutral-950 p-6 text-[15px] leading-relaxed font-medium text-pretty text-white"
            >
              <span
                class="mb-2 block font-mono text-[11px] tracking-[0.12em] text-brand uppercase"
                >{{ t("landing.warningLabel") }}</span
              >
              {{ t("landing.warning") }}
            </p>
          </div>
        </div>
      </section>

      <section class="mx-auto max-w-6xl px-5 py-20 sm:py-24">
        <p class="eyebrow">{{ t("landing.faqEyebrow") }}</p>
        <h2
          class="mt-4 text-[30px] leading-tight font-semibold tracking-[-0.03em] sm:text-[36px]"
        >
          {{ t("landing.faqTitle") }}
        </h2>
        <div
          class="mt-8 max-w-3xl divide-y divide-black/8 border-y border-black/8"
        >
          <details v-for="key in FAQ" :key="key" class="group py-1">
            <summary
              class="flex cursor-pointer list-none items-center justify-between gap-4 rounded-md py-4 text-[16px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden"
            >
              {{ t(`landing.faq.${key}.q`) }}
              <IconPlus
                class="size-4 shrink-0 text-neutral-400 transition-transform duration-200 ease-out group-open:rotate-45"
              />
            </summary>
            <p
              class="pb-5 text-[15px] leading-relaxed text-pretty text-neutral-600"
            >
              {{ t(`landing.faq.${key}.a`) }}
            </p>
          </details>
        </div>
        <div class="mt-12">
          <UiButton :to="localePath('/play')" variant="brand" size="lg" arrow>{{
            t("landing.open")
          }}</UiButton>
        </div>
      </section>
    </main>

    <footer class="border-t border-black/6">
      <div
        class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-[13px] text-neutral-500"
      >
        <p>{{ t("landing.footer") }}</p>
        <a
          href="https://institutobitcoin.pt"
          class="rounded font-medium text-neutral-950 underline decoration-black/20 underline-offset-4 transition-colors duration-150 hover:decoration-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          institutobitcoin.pt
        </a>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { APP_IDS } from "~/composables/usePlaygroundStore";
import type { AppId } from "~/composables/usePlaygroundStore";

const STEPS: { key: string; app: AppId }[] = [
  { app: "bluewallet", key: "wallet" },
  { app: "faucet", key: "faucet" },
  { app: "mempool", key: "send" },
  { app: "miner", key: "mine" },
];
const REAL = ["keys", "txs", "fees", "blocks"] as const;
const NOT_REAL = ["coins", "network", "names"] as const;
const FAQ = ["real", "mistake", "data", "reset", "share", "names"] as const;

const { t, locale } = useI18n();
const localePath = useLocalePath();
const config = useRuntimeConfig();
const i18nHead = useLocaleHead();

const siteUrl = String(config.public.SITE_URL);
const pageUrl = computed(() =>
  `${siteUrl}${localePath("/")}`.replace(/\/$/, "")
);

useHead(() => ({
  htmlAttrs: { lang: i18nHead.value.htmlAttrs?.lang },
  link: [...(i18nHead.value.link ?? [])],
  meta: [...(i18nHead.value.meta ?? [])],
}));

useSeoMeta({
  description: () => t("landing.seoDescription"),
  ogDescription: () => t("landing.seoDescription"),
  ogLocale: () => (locale.value === "pt" ? "pt_PT" : "en_US"),
  ogSiteName: "Instituto Português de Bitcoin",
  ogTitle: () => t("landing.seoTitle"),
  ogType: "website",
  ogUrl: () => pageUrl.value,
  robots: "index, follow",
  title: () => t("landing.seoTitle"),
  twitterCard: "summary",
  twitterDescription: () => t("landing.seoDescription"),
  twitterSite: "@ipbitcoin",
  twitterTitle: () => t("landing.seoTitle"),
});
</script>
