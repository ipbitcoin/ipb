import tailwindcss from "@tailwindcss/vite";

const SITE_URL = "https://links.institutobitcoin.pt";
const IMAGE_QUALITY = 80;

// Same image cache as apps/www (see its nuxt.config.ts): R2 keys are never
// overwritten, so a transformed image stays valid for Vercel's 31-day maximum.
const vercelImages = {
  minimumCacheTTL: 60 * 60 * 24 * 31,
  qualities: [IMAGE_QUALITY],
};

export default defineNuxtConfig({
  app: {
    head: {
      // iOS Safari only shows :active styles once the page listens for
      // touches; an empty handler is enough, and the page stays script-free.
      bodyAttrs: { ontouchstart: "" },
      htmlAttrs: { lang: "pt-PT" },
      link: [
        { href: "/favicon.png", rel: "icon", type: "image/png" },
        { href: "/apple-touch-icon.png", rel: "apple-touch-icon" },
        { href: `${SITE_URL}/`, rel: "canonical" },
      ],
      meta: [
        { content: "#ffffff", name: "theme-color" },
        { content: "telephone=no", name: "format-detection" },
      ],
    },
  },
  compatibilityDate: "2025-07-15",
  css: ["~/assets/css/main.css"],
  devServer: { port: 3002 },
  devtools: { enabled: false },
  extends: ["@ipb/ui"],
  googleFonts: {
    display: "swap",
    families: {
      "Geist Mono": [500],
      Inter: [400, 500, 600],
    },
  },
  image: {
    domains: ["cdn.institutobitcoin.pt"],
    format: ["webp"],
    quality: IMAGE_QUALITY,
    screens: { xs: 320 },
  },
  modules: ["@nuxtjs/google-fonts", "@nuxt/image"],
  nitro: {
    vercel: { config: { images: vercelImages } },
  },
  routeRules: {
    // One page of plain HTML and CSS: no framework JavaScript at all. Vercel
    // caches it at the edge and renders it again at most once a minute, so
    // an edit in the admin shows within about a minute, with no rebuild.
    // `allowQuery: []`: one cached copy whatever the query string, so the
    // utm_* and fbclid that social apps add don't each force a fresh render.
    "/": { isr: { allowQuery: [], expiration: 60 }, noScripts: true },
    // Counted redirects: never cached.
    "/go/**": { headers: { "cache-control": "no-store" } },
  },
  runtimeConfig: {
    // Lets /go/<id> count clicks; must match the Convex env SERVICE_KEY.
    SERVICE_KEY: process.env.SERVICE_KEY,
    public: {
      CONVEX_URL: process.env.CONVEX_URL,
      SITE_URL,
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
