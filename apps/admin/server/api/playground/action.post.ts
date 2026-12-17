import { api } from "@ipb/playground-backend/api";

const ACTIONS = ["mine", "pause", "resume", "reset"] as const;
type Action = (typeof ACTIONS)[number];

function isAction(value: unknown): value is Action {
  return ACTIONS.some((action) => action === value);
}

/** Mine a block now, pause or resume mining, or start a new chain. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  const { action } = await readBody<{ action?: unknown }>(event);
  if (!isAction(action)) {
    throw createError({ message: "Ação desconhecida", statusCode: 400 });
  }
  const { convex, serviceKey } = playgroundClient();
  try {
    if (action === "mine") {
      await convex.mutation(api.admin.mineNow, { serviceKey });
    } else if (action === "reset") {
      await convex.action(api.admin.resetChain, { serviceKey });
    } else {
      await convex.mutation(api.admin.setPaused, {
        paused: action === "pause",
        serviceKey,
      });
    }
  } catch (error) {
    throw playgroundError(error, "A ação falhou.");
  }
  return { ok: true };
});
