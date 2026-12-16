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
    "font-src 'self' https://fonts.gstatic.com",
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

const appHeaders = { "X-Robots-Tag": "noindex" };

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
      ],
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
        files: ["pt.json", "bluewallet.pt.json", "mempool.pt.json"],
        language: "pt-PT",
        name: "Português",
      },
      {
        code: "en",
        files: ["en.json", "bluewallet.en.json", "mempool.en.json"],
        language: "en-US",
        name: "English",
      },
    ],
    strategy: "prefix_except_default",
  },
  modules: ["reka-ui/nuxt", "@nuxtjs/google-fonts", "@nuxtjs/i18n"],
  routeRules: {
    // The landing page is the only indexed, server-rendered page. The apps
    // need the browser (keys, camera, workers), so they render there.
    "/**": { headers: securityHeaders },
    "/en/play/**": { headers: appHeaders, ssr: false },
    "/play/**": { headers: appHeaders, ssr: false },
  },
  runtimeConfig: {
    public: {
      // The playground's own Convex deployment, not the main site's.
      CONVEX_URL: process.env.CONVEX_URL,
      SITE_URL,
    },
  },
  vite: {
    plugins: [tailwindcss()],
    worker: { format: "es" },
  },
});
