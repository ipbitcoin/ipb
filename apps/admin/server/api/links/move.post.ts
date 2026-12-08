import { api } from "@ipb/backend/api";
import { isLinkKind } from "@ipb/backend/lib";
import { ConvexError } from "convex/values";

/** A drag on the Links screen: the link's new kind and place within it. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  const { id, kind, order } = await readBody<{
    id?: unknown;
    kind?: unknown;
    order?: unknown;
  }>(event);
  if (
    typeof id !== "string" ||
    !isLinkKind(kind) ||
    typeof order !== "number"
  ) {
    throw createError({
      message: "id, kind and order required",
      statusCode: 400,
    });
  }

  const config = useRuntimeConfig();
  try {
    await convexClient().mutation(api.links.adminMove, {
      id,
      kind,
      order,
      serviceKey: config.SERVICE_KEY,
    });
  } catch (error) {
    throw createError({
      // A refusal written for people (ConvexError) reaches the admin as is.
      message:
        error instanceof ConvexError
          ? String(error.data)
          : error instanceof Error
            ? error.message
            : "Move failed",
      statusCode: 400,
    });
  }
  return { ok: true };
});
