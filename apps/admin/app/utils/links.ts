import { LINK_ICONS, LINK_KINDS } from "@ipb/backend/lib";
import type { LinkView } from "@ipb/ui/links";

export type LinkKind = (typeof LINK_KINDS)[number];
export type LinkIcon = (typeof LINK_ICONS)[number];

/** A link as the admin reads it from Convex. */
export interface LinkDoc {
  _id: string;
  clicks: number;
  endsAt?: number;
  icon?: LinkIcon;
  imageKey?: string;
  kind: LinkKind;
  order: number;
  published: boolean;
  startsAt?: number;
  subtitle?: string;
  title: string;
  updatedAt: number;
  url: string;
}

export function isLinkKind(value: string): value is LinkKind {
  return LINK_KINDS.some((kind) => kind === value);
}

export function isLinkIcon(value: string): value is LinkIcon {
  return LINK_ICONS.some((icon) => icon === value);
}

export const KIND_GROUPS: {
  key: LinkKind;
  label: string;
  description: string;
}[] = [
  {
    description: "Cartões grandes no topo, com imagem.",
    key: "featured",
    label: "Destaque",
  },
  { description: "A lista principal.", key: "link", label: "Links" },
  {
    description: "Ícones redondos por baixo do nome.",
    key: "social",
    label: "Redes sociais",
  },
];

export const ICON_LABELS: Record<LinkIcon, string> = {
  book: "Livro",
  calendar: "Evento",
  discord: "Discord",
  document: "Documento",
  email: "Email",
  github: "GitHub",
  heart: "Donativo",
  instagram: "Instagram",
  link: "Link",
  linkedin: "LinkedIn",
  nostr: "Nostr",
  podcast: "Podcast",
  spotify: "Spotify",
  substack: "Substack",
  telegram: "Telegram",
  tiktok: "TikTok",
  video: "Vídeo",
  website: "Website",
  whatsapp: "WhatsApp",
  x: "X",
  youtube: "YouTube",
};

/** Hosts whose icon is obvious, so pasting a URL picks it. */
const HOST_ICONS: [RegExp, LinkIcon][] = [
  [/(^|\.)(x|twitter)\.com$/, "x"],
  [/(^|\.)linkedin\.com$/, "linkedin"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)spotify\.com$/, "spotify"],
  [/(^|\.)substack\.com$/, "substack"],
  [/(^|\.)github\.com$/, "github"],
  [/(^|\.)(discord\.gg|discord\.com)$/, "discord"],
  [/(^|\.)(t\.me|telegram\.me)$/, "telegram"],
  [/(^|\.)(wa\.me|whatsapp\.com)$/, "whatsapp"],
  [/(^|\.)(primal\.net|njump\.me|snort\.social|iris\.to)$/, "nostr"],
];

/** A URL's host without `www.`, or the address itself for mailto/tel. */
export function hostOf(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname
      ? parsed.hostname.replace(/^www\./, "")
      : parsed.pathname;
  } catch {
    return "";
  }
}

/** The icon a URL suggests, if any. */
export function iconForUrl(url: string): LinkIcon | undefined {
  if (url.startsWith("mailto:")) {
    return "email";
  }
  if (/^nostr:|^https?:\/\/[^/]+\/(npub|nprofile)1/.test(url)) {
    return "nostr";
  }
  const host = hostOf(url);
  return host ? HOST_ICONS.find(([re]) => re.test(host))?.[1] : undefined;
}

export type LinkStatus = "draft" | "scheduled" | "expired" | "live";

/** What visitors see of a link right now. */
export function linkStatus(link: LinkDoc, now: number): LinkStatus {
  if (!link.published) {
    return "draft";
  }
  if (link.startsAt !== undefined && now < link.startsAt) {
    return "scheduled";
  }
  if (link.endsAt !== undefined && link.endsAt <= now) {
    return "expired";
  }
  return "live";
}

/** The links page as it looks now, drawn by the shared LinksPage. */
export function previewLinks(
  links: LinkDoc[],
  now: number,
  cdnHost: string
): LinkView[] {
  return links
    .filter((link) => linkStatus(link, now) === "live")
    .map((link) => ({
      href: link.url,
      icon: link.icon ?? null,
      id: link._id,
      image: link.imageKey
        ? { src: `https://${cdnHost}/${link.imageKey}` }
        : null,
      kind: link.kind,
      subtitle: link.subtitle ?? null,
      title: link.title,
    }));
}

/** The fields a link is saved with: what adminCreate / adminUpdate take. */
export function linkPayload(link: LinkDoc) {
  return {
    endsAt: link.endsAt,
    icon: link.icon,
    imageKey: link.imageKey,
    kind: link.kind,
    order: link.order,
    published: link.published,
    startsAt: link.startsAt,
    subtitle: link.subtitle,
    title: link.title,
    url: link.url,
  };
}

/** "YYYY-MM-DDTHH:mm" in local time, as <input type="datetime-local"> wants. */
export function toLocalInput(ms: number | undefined): string {
  if (ms === undefined) {
    return "";
  }
  const date = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The moment a datetime-local value names, or undefined when it's empty. */
export function fromLocalInput(value: string): number | undefined {
  if (!value) {
    return undefined;
  }
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? undefined : ms;
}

const SHORT_DATE = new Intl.DateTimeFormat("pt-PT", {
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  month: "short",
});

export function formatMoment(ms: number): string {
  return SHORT_DATE.format(ms);
}
