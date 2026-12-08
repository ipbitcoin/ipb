import { v } from "convex/values";

// Convex runtime exposes env vars via process.env inside its V8 isolate.
declare const process: { env: Record<string, string | undefined> };

export const localeArg = v.union(v.literal("pt"), v.literal("en"));

/**
 * Swatches a board label can wear, in palette order; the admin maps each to
 * its classes. Also read by the admin's MCP tools (via `@ipb/backend/lib`).
 */
export const LABEL_COLORS = [
  "gray",
  "blue",
  "green",
  "yellow",
  "orange",
  "red",
  "pink",
  "purple",
  "teal",
] as const;

export const labelColor = v.union(
  ...LABEL_COLORS.map((color) => v.literal(color))
);

/** The tasks board's columns, in order. */
export const TASK_STATUSES = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "done",
] as const;

export const taskStatus = v.union(
  ...TASK_STATUSES.map((status) => v.literal(status))
);

/** The social media board's columns, in order. */
export const IDEA_STATUSES = [
  "draft",
  "pending",
  "approved",
  "recorded",
  "edited",
  "posted",
] as const;

export const ideaStatus = v.union(
  ...IDEA_STATUSES.map((status) => v.literal(status))
);

/** Where a social media idea can be posted. */
export const IDEA_PLATFORMS = ["youtube", "tiktok", "instagram", "x"] as const;

export const ideaPlatform = v.union(
  ...IDEA_PLATFORMS.map((platform) => v.literal(platform))
);
/**
 * Where a link sits on links.institutobitcoin.pt: a large card at the top, a
 * row in the main list, or a round icon under the institute's name.
 */
export const LINK_KINDS = ["featured", "link", "social"] as const;

export const linkKind = v.union(...LINK_KINDS.map((kind) => v.literal(kind)));

export function isLinkKind(
  value: unknown
): value is (typeof LINK_KINDS)[number] {
  return LINK_KINDS.some((kind) => kind === value);
}

/** The marks a link can wear; the shared UI layer draws each one. */
export const LINK_ICONS = [
  "x",
  "linkedin",
  "nostr",
  "youtube",
  "instagram",
  "tiktok",
  "spotify",
  "substack",
  "github",
  "discord",
  "telegram",
  "whatsapp",
  "website",
  "link",
  "email",
  "calendar",
  "document",
  "book",
  "podcast",
  "video",
  "heart",
] as const;

export const linkIcon = v.union(...LINK_ICONS.map((icon) => v.literal(icon)));

export function isLinkIcon(
  value: unknown
): value is (typeof LINK_ICONS)[number] {
  return LINK_ICONS.some((icon) => icon === value);
}

/** Addresses a link may point to: web pages, email and phone numbers. */
export function isLinkUrl(url: string): boolean {
  return /^(?:https?:\/\/[^\s/]+\.[^\s]+|mailto:\S+@\S+|tel:\+?[\d -]+)$/i.test(
    url
  );
}

export type Locale = "pt" | "en";

export interface LocalizedString {
  pt: string;
  en: string;
}
export interface LocalizedOptional {
  pt?: string;
  en?: string;
}

/** Resolve a localized field to the requested locale, falling back to the other. */
export function pick(field: LocalizedString, locale: Locale): string {
  return field[locale] || field[locale === "pt" ? "en" : "pt"];
}

export function pickOpt(
  field: LocalizedOptional | undefined,
  locale: Locale
): string | undefined {
  if (!field) {
    return undefined;
  }
  return field[locale] ?? field[locale === "pt" ? "en" : "pt"];
}

/** Absolute public URL for an R2 object, served via the CDN custom domain. */
export function mediaUrl(key: string): string {
  const host = process.env.CDN_HOST ?? "cdn.institutobitcoin.pt";
  return `https://${host}/${key}`;
}

/** Guard for service (admin/webhook) functions. Throws unless key matches. */
export function assertServiceKey(serviceKey: string): void {
  const expected = process.env.SERVICE_KEY;
  if (!expected || serviceKey !== expected) {
    throw new Error("Invalid service key");
  }
}
