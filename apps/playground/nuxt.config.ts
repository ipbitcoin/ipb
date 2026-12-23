import tailwindcss from "@tailwindcss/vite";

const SITE_URL = "https://playground.institutobitcoin.pt";

const convexOrigin = process.env.CONVEX_URL
  ? new URL(process.env.CONVEX_URL).origin
  : "";

/**
 * The apps hold keys in localStorage, so no page loads third-party code:
 * scripts from this origin only (inline for Nuxt's config payload), data from
 * the Convex deployment only. Every route gets it, since the landing page
 * navigates into the apps without a full page load.
 */
const securityHeaders = {
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    `connect-src 'self' ${convexOrigin} ${convexOrigin.replace(/^http/, "ws")}`,
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; "),
  "Referrer-Policy": "no-referrer",
};

const DESCRIPTION =
  "Pratique bitcoin com apps reais de carteira e explorador numa rede de brincar gerida pelo Instituto Português de Bitcoin. Moedas grátis, sem risco.";

export default defineNuxtConfig({
  app: {
    head: {
      link: [
        { href: "/favicon.png", rel: "icon", type: "image/png" },
        { href: "/apple-touch-icon.png", rel: "apple-touch-icon" },
      ],
      meta: [
        { content: "#ffffff", name: "theme-color" },
        { content: "telephone=no", name: "format-detection" },
        // The page renders in the browser: these reach crawlers and link
        // previews before it does.
        { content: DESCRIPTION, name: "description" },
        { content: "Instituto Português de Bitcoin", property: "og:site_name" },
        { content: "website", property: "og:type" },
        { content: SITE_URL, property: "og:url" },
        { content: DESCRIPTION, property: "og:description" },
      ],
      title: "Playground de Bitcoin — Instituto Português de Bitcoin",
    },
  },
  compatibilityDate: "2025-07-15",
  css: ["~/assets/css/main.css"],
  devServer: { port: 3003 },
  devtools: { enabled: false },
  extends: ["@ipb/ui"],
  googleFonts: {
    display: "swap",
    families: {
      // Sparrow's fixed-width font, for addresses, amounts and hex.
      "Fragment Mono": [400],
      "Geist Mono": [400, 500],
      Inter: [400, 500, 600, 700],
    },
  },
  i18n: {
    baseUrl: SITE_URL,
    defaultLocale: "pt",
    locales: [
      {
        code: "pt",
        files: [
          "pt.json",
          "bevolut.pt.json",
          "blockstream.pt.json",
          "bluewallet.pt.json",
          "jade.pt.json",
          "mempool.pt.json",
          "sparrow.pt.json",
        ],
        language: "pt-PT",
        name: "Português",
      },
      {
        code: "en",
        files: [
          "en.json",
          "bevolut.en.json",
          "blockstream.en.json",
          "bluewallet.en.json",
          "jade.en.json",
          "mempool.en.json",
          "sparrow.en.json",
        ],
        language: "en-US",
        name: "English",
      },
    ],
    strategy: "prefix_except_default",
  },
  modules: ["reka-ui/nuxt", "@nuxtjs/google-fonts", "@nuxtjs/i18n"],
  routeRules: {
    "/**": { headers: securityHeaders },
    // A parody of a bank: search engines shouldn't offer it as one.
    "/bevolut": { headers: { "X-Robots-Tag": "noindex" } },
    "/en/bevolut": { headers: { "X-Robots-Tag": "noindex" } },
    // The apps once lived under /play.
    "/en/play": { redirect: "/en" },
    "/en/play/**": { redirect: "/en/**" },
    "/play": { redirect: "/" },
    "/play/**": { redirect: "/**" },
  },
  runtimeConfig: {
    public: {
      // The playground's own Convex deployment, not the main site's.
      CONVEX_URL: process.env.CONVEX_URL,
      SITE_URL,
    },
  },
  // The apps need the browser (keys, camera, workers), so every page
  // renders there.
  ssr: false,
  vite: {
    plugins: [tailwindcss()],
    worker: { format: "es" },
  },
});
