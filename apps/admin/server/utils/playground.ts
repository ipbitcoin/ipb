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

/** A refusal's text: written for people, or a code such as `not-ready`. */
function refusalMessage(data: unknown): string {
  if (typeof data === "string") {
    return data;
  }
  const code =
    typeof data === "object" && data !== null ? Reflect.get(data, "code") : "";
  return typeof code === "string" && code ? `Recusado: ${code}` : "";
}

/**
 * A Convex refusal reaches the admin; anything else is logged and replaced
 * by the fallback, so internals stay on the server.
 */
export function playgroundError(error: unknown, fallback: string) {
  if (error instanceof ConvexError) {
    return createError({
      message: refusalMessage(error.data) || fallback,
      statusCode: 400,
    });
  }
  console.error(error);
  return createError({ message: fallback, statusCode: 502 });
}
