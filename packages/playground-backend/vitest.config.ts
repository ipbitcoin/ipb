import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Convex functions run in a V8 isolate, closer to edge-runtime than Node.
    environment: "edge-runtime",
    server: { deps: { inline: ["convex-test"] } },
  },
});
