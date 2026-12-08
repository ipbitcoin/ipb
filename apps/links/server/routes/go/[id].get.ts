import { api } from "@ipb/backend/api";
import { ConvexHttpClient } from "convex/browser";

/** Link previewers and crawlers: sent on, never counted. */
const BOTS =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|skype|curl|wget|python|headless/i;

/**
 * Counts a click on a link and sends the visitor on. A link that's gone,
 * unpublished or out of its schedule leads back to the page instead. When
 * counting fails the visitor still gets where they were going.
 */
export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") ?? "";
  const config = useRuntimeConfig();
  const convex = new ConvexHttpClient(String(config.public.CONVEX_URL));
  const now = Date.now();

  let url: string | null = null;
  try {
    url = BOTS.test(getHeader(event, "user-agent") ?? "")
      ? await convex.query(api.links.target, { id, now })
      : await convex.mutation(api.links.click, {
          id,
          serviceKey: String(config.SERVICE_KEY),
        });
  } catch (error) {
    console.error("links: click failed", error);
    url = await convex.query(api.links.target, { id, now }).catch(() => null);
  }
  return sendRedirect(event, url ?? "/", 302);
});
