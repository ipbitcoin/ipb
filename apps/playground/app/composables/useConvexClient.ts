import type { ConvexClient } from "convex/browser";

let client: ConvexClient | undefined;

export function setConvexClient(value: ConvexClient): void {
  client = value;
}

/**
 * The shared Convex client. Unlike `useNuxtApp()`, it works outside
 * component setup too: wallets added later subscribe from watchers.
 */
export function useConvexClient(): ConvexClient {
  if (!client) {
    throw new Error("Convex client not ready");
  }
  return client;
}
