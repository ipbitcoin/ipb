import { api } from "@ipb/playground-backend/api";

/** The chain, faucet and bots at a glance, plus every setting. */
export default defineEventHandler(async (event) => {
  await requireAdmin(event);
  const { convex, serviceKey } = playgroundClient();
  return await convex.query(api.admin.overview, { serviceKey });
});
