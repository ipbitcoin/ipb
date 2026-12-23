import { api } from "@ipb/playground-backend/api";
import { isNumericSetting } from "@ipb/playground-backend/shared/limits";
import type { FunctionArgs } from "convex/server";

type Patch = FunctionArgs<typeof api.admin.updateSettings>["patch"];

function isToggle(
  key: string
): key is "bankFrozen" | "faucetEnabled" | "trafficEnabled" {
  return (
    key === "bankFrozen" || key === "faucetEnabled" || key === "trafficEnabled"
  );
}

/** Changed settings only; Convex checks the ranges. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  const body = await readBody<{ patch?: unknown }>(event);
  const patch: Patch = {};
  if (typeof body.patch === "object" && body.patch !== null) {
    for (const [key, value] of Object.entries(body.patch)) {
      if (isNumericSetting(key) && typeof value === "number") {
        patch[key] = value;
      } else if (isToggle(key) && typeof value === "boolean") {
        patch[key] = value;
      } else {
        throw createError({
          message: `Definição inválida: ${key}`,
          statusCode: 400,
        });
      }
    }
  }
  const { convex, serviceKey } = playgroundClient();
  try {
    await convex.mutation(api.admin.updateSettings, { patch, serviceKey });
  } catch (error) {
    throw playgroundError(error, "Não foi possível guardar.");
  }
  return { ok: true };
});
