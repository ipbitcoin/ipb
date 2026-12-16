import { ConvexError } from "convex/values";

/** The `code` the backend refused with, or "unknown". */
export function errorCode(error: unknown): string {
  if (error instanceof ConvexError) {
    const data: unknown = error.data;
    if (typeof data === "object" && data !== null) {
      const code: unknown = Reflect.get(data, "code");
      if (typeof code === "string") {
        return code;
      }
    }
  }
  return "unknown";
}

/** When a cooldown ends, if the refusal carried one. */
export function errorRetryAt(error: unknown): number | null {
  if (error instanceof ConvexError) {
    const data: unknown = error.data;
    if (typeof data === "object" && data !== null) {
      const retryAt: unknown = Reflect.get(data, "retryAt");
      if (typeof retryAt === "number") {
        return retryAt;
      }
    }
  }
  return null;
}
