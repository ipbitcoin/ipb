import { api } from "@ipb/backend/api";
import { LINK_KINDS } from "@ipb/backend/lib";

function isLinkKind(value: unknown): value is (typeof LINK_KINDS)[number] {
  return LINK_KINDS.some((kind) => kind === value);
}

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
      message: error instanceof Error ? error.message : "Move failed",
      statusCode: 400,
    });
  }
  return { ok: true };
});
