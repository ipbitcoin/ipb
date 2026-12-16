import { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";

/** The playground's Convex deployment and its key, or a 503 if unset. */
export function playgroundClient() {
  const config = useRuntimeConfig();
  const url = String(config.PLAYGROUND_CONVEX_URL);
  const serviceKey = String(config.PLAYGROUND_SERVICE_KEY);
  if (!url || !serviceKey) {
    throw createError({
      message: "Playground não configurado (PLAYGROUND_CONVEX_URL).",
      statusCode: 503,
    });
  }
  return { convex: new ConvexHttpClient(url), serviceKey };
}

/** A Convex refusal written for people reaches the admin as is. */
export function playgroundError(error: unknown, fallback: string) {
  return createError({
    message:
      error instanceof ConvexError
        ? String(error.data)
        : error instanceof Error
          ? error.message
          : fallback,
    statusCode: 400,
  });
}
