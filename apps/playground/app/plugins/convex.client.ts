import { ConvexClient } from "convex/browser";

/** One websocket to the playground's Convex deployment, shared by every app. */
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig();
  const convex = new ConvexClient(String(config.public.CONVEX_URL));
  setConvexClient(convex);
  return { provide: { convex } };
});
