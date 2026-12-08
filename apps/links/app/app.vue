<template>
  <div class="min-h-dvh font-brand">
    <LinksPage :links="links" />
  </div>
</template>

<script setup lang="ts">
import { api } from "@ipb/backend/api";
import type { LinkView } from "@ipb/ui/links";
import { ConvexHttpClient } from "convex/browser";

const NAME = "Instituto Português de Bitcoin";
const TITLE = `${NAME} — Links`;
const DESCRIPTION =
  "Todos os links do Instituto Português de Bitcoin: artigos, formações, eventos e redes sociais.";

const config = useRuntimeConfig();
const siteUrl = String(config.public.SITE_URL);
const img = useImage();

const { data, error } = await useAsyncData("links", () =>
  new ConvexHttpClient(String(config.public.CONVEX_URL)).query(
    api.links.list,
    // To the minute: schedules turn over, and Convex's cache still holds.
    { now: Math.floor(Date.now() / 60_000) * 60_000 }
  )
);
// An error page isn't cached by Vercel's ISR; an empty page would be.
if (error.value) {
  throw createError({
    fatal: true,
    message: "Links unavailable",
    statusCode: 503,
  });
}

/** Covers fill the column; thumbnails are drawn at 44px. */
function imageFor(url: string, kind: LinkView["kind"]) {
  const { src, srcset, sizes } =
    kind === "featured"
      ? img.getSizes(url, { sizes: "xs:100vw sm:480px" })
      : img.getSizes(url, { densities: "x1 x2", sizes: "44px" });
  return { sizes, src: src ?? url, srcset };
}

const links = computed<LinkView[]>(() =>
  (data.value ?? []).map((link) => ({
    href: `/go/${link.id}`,
    icon: link.icon,
    id: link.id,
    image: link.imageUrl ? imageFor(link.imageUrl, link.kind) : null,
    kind: link.kind,
    subtitle: link.subtitle,
    title: link.title,
  }))
);

const ogImage = `${siteUrl}/og-image.png`;

useSeoMeta({
  description: DESCRIPTION,
  ogDescription: DESCRIPTION,
  ogImage,
  ogImageAlt: `${NAME} — links.institutobitcoin.pt`,
  ogImageHeight: 630,
  ogImageType: "image/png",
  ogImageWidth: 1200,
  ogLocale: "pt_PT",
  ogSiteName: NAME,
  ogTitle: TITLE,
  ogType: "website",
  ogUrl: `${siteUrl}/`,
  robots: "index, follow, max-image-preview:large",
  title: TITLE,
  twitterCard: "summary_large_image",
  twitterDescription: DESCRIPTION,
  twitterImage: ogImage,
  twitterSite: "@ipbitcoin",
  twitterTitle: TITLE,
});

// The institute and its profiles, for search engines; the social links are
// the `sameAs` list, so it follows the admin.
useHead(() => ({
  script: [
    {
      // `<` escaped so no value can close the script tag early.
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@id": "https://institutobitcoin.pt/#organization",
            "@type": "Organization",
            logo: "https://institutobitcoin.pt/brand/ipb-logo.svg",
            name: NAME,
            sameAs: (data.value ?? [])
              .filter(
                (link) => link.kind === "social" && link.url.startsWith("http")
              )
              .map((link) => link.url),
            url: "https://institutobitcoin.pt",
          },
          {
            "@type": "ProfilePage",
            about: { "@id": "https://institutobitcoin.pt/#organization" },
            description: DESCRIPTION,
            inLanguage: "pt-PT",
            name: TITLE,
            url: `${siteUrl}/`,
          },
        ],
      }).replaceAll("<", "\\u003c"),
      type: "application/ld+json",
    },
    // Vercel Web Analytics, without the framework: a plain deferred script.
    ...(import.meta.dev
      ? []
      : [{ defer: true, src: "/_vercel/insights/script.js" }]),
  ],
}));
</script>
