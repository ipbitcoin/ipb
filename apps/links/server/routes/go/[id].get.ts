import { api } from "@ipb/backend/api";
import { ConvexHttpClient } from "convex/browser";

/**
 * Counts a click on a link and sends the visitor on. A link that's gone,
 * unpublished or out of its schedule leads back to the page instead.
 */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") ?? "";
  const config = useRuntimeConfig();
  const convex = new ConvexHttpClient(String(config.public.CONVEX_URL));

  let url: string | null = null;
  try {
    url = await convex.mutation(api.links.click, { id });
  } catch (error) {
    console.error("links: click failed", error);
  }
  return sendRedirect(event, url ?? "/", 302);
});
