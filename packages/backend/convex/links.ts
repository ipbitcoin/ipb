import { ConvexError, v } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import {
  assertServiceKey,
  isLinkUrl,
  LINK_KINDS,
  linkIcon,
  linkKind,
  mediaUrl,
} from "./lib";

/** Published, and inside its schedule window if it has one. */
function isLive(link: Doc<"links">, now: number): boolean {
  return (
    link.published &&
    (link.startsAt === undefined || link.startsAt <= now) &&
    (link.endsAt === undefined || now < link.endsAt)
  );
}

/** Every link, kind by kind, each kind in page order. */
async function allInOrder(ctx: QueryCtx): Promise<Doc<"links">[]> {
  const groups = await Promise.all(
    LINK_KINDS.map((kind) =>
      ctx.db
        .query("links")
        .withIndex("by_kind_order", (q) => q.eq("kind", kind))
        .order("asc")
        .collect()
    )
  );
  return groups.flat();
}

/** The live links, as links.institutobitcoin.pt shows them. */
export const list = query({
  // The caller's clock, so schedules turn over: Convex caches a query by its
  // arguments and the rows it read, never by the time it ran.
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const links = await allInOrder(ctx);
    return links
      .filter((link) => isLive(link, args.now))
      .map((link) => ({
        icon: link.icon ?? null,
        id: link._id,
        imageUrl: link.imageKey ? mediaUrl(link.imageKey) : null,
        kind: link.kind,
        subtitle: link.subtitle ?? null,
        title: link.title,
        url: link.url,
      }));
  },
});

/** Where a live link goes; null for an id that isn't one. */
export const target = query({
  args: { id: v.string(), now: v.number() },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("links", args.id);
    const link = id ? await ctx.db.get(id) : null;
    return link && isLive(link, args.now) ? link.url : null;
  },
});

/**
 * Counts a visit through links.institutobitcoin.pt/go/<id> and returns where
 * it goes; null for an id that isn't a live link. Only that route counts.
 */
export const click = mutation({
  args: { id: v.string(), serviceKey: v.string() },
  handler: async (ctx, args) => {
    assertServiceKey(args.serviceKey);
    const id = ctx.db.normalizeId("links", args.id);
    if (!id) {
      return null;
    }
    const link = await ctx.db.get(id);
    if (!link || !isLive(link, Date.now())) {
      return null;
    }
    await ctx.db.patch(id, { clicks: link.clicks + 1 });
    return link.url;
  },
});

// ── Admin ──────────────────────────────────────────────────────────────────

const linkFields = {
  endsAt: v.optional(v.number()),
  icon: v.optional(linkIcon),
  imageKey: v.optional(v.string()),
  kind: linkKind,
  order: v.number(),
  published: v.boolean(),
  startsAt: v.optional(v.number()),
  subtitle: v.optional(v.string()),
  title: v.string(),
  url: v.string(),
};

const MAX_TITLE = 80;
const MAX_SUBTITLE = 120;

interface LinkInput {
  endsAt?: number;
  icon?: string;
  kind: string;
  imageKey?: string;
  startsAt?: number;
  subtitle?: string;
  title: string;
  url: string;
}

/** Social links are drawn as their icon alone, so they need one. */
function assertIconFits(kind: string, icon: string | undefined): void {
  if (kind === "social" && !icon) {
    throw new ConvexError("As redes sociais precisam de um ícone.");
  }
}

/** Trims the text, drops empty optionals and rejects what can't be shown. */
function clean<T extends LinkInput>(fields: T): T {
  const title = fields.title.trim();
  const url = fields.url.trim();
  const subtitle = fields.subtitle?.trim() || undefined;
  const imageKey = fields.imageKey || undefined;
  if (!title) {
    throw new ConvexError("O título é obrigatório.");
  }
  if (title.length > MAX_TITLE || (subtitle?.length ?? 0) > MAX_SUBTITLE) {
    throw new ConvexError(
      `Texto demasiado longo: título até ${MAX_TITLE}, subtítulo até ${MAX_SUBTITLE} caracteres.`
    );
  }
  assertIconFits(fields.kind, fields.icon);
  if (!isLinkUrl(url)) {
    throw new ConvexError("URL inválido: use https://…, mailto:… ou tel:…");
  }
  if (
    fields.startsAt !== undefined &&
    fields.endsAt !== undefined &&
    fields.endsAt <= fields.startsAt
  ) {
    throw new ConvexError("O fim tem de ser depois do início.");
  }
  return { ...fields, imageKey, subtitle, title, url };
}

export const adminList = query({
  args: { serviceKey: v.string() },
  handler: async (ctx, args) => {
    assertServiceKey(args.serviceKey);
    return await allInOrder(ctx);
  },
});

export const adminGet = query({
  args: { id: v.id("links"), serviceKey: v.string() },
  handler: async (ctx, args) => {
    assertServiceKey(args.serviceKey);
    return await ctx.db.get(args.id);
  },
});

export const adminCreate = mutation({
  args: { serviceKey: v.string(), ...linkFields },
  handler: async (ctx, args) => {
    assertServiceKey(args.serviceKey);
    const { serviceKey: _serviceKey, ...fields } = args;
    return await ctx.db.insert("links", {
      ...clean(fields),
      clicks: 0,
      updatedAt: Date.now(),
    });
  },
});

export const adminUpdate = mutation({
  args: { id: v.id("links"), serviceKey: v.string(), ...linkFields },
  handler: async (ctx, args) => {
    assertServiceKey(args.serviceKey);
    const { serviceKey: _serviceKey, id, ...fields } = args;
    const cleaned = clean(fields);
    // `patch` leaves a field alone when it's missing, so a cleared optional
    // must be set to undefined explicitly to be removed.
    await ctx.db.patch(id, {
      endsAt: cleaned.endsAt,
      icon: cleaned.icon,
      imageKey: cleaned.imageKey,
      kind: cleaned.kind,
      order: cleaned.order,
      published: cleaned.published,
      startsAt: cleaned.startsAt,
      subtitle: cleaned.subtitle,
      title: cleaned.title,
      updatedAt: Date.now(),
      url: cleaned.url,
    });
  },
});

/** A drag on the admin's list: the link's new kind and place within it. */
export const adminMove = mutation({
  args: {
    id: v.string(),
    kind: linkKind,
    order: v.number(),
    serviceKey: v.string(),
  },
  handler: async (ctx, args) => {
    assertServiceKey(args.serviceKey);
    const id = ctx.db.normalizeId("links", args.id);
    const link = id ? await ctx.db.get(id) : null;
    if (!id || !link) {
      throw new ConvexError("Link não encontrado.");
    }
    assertIconFits(args.kind, link.icon);
    await ctx.db.patch(id, {
      kind: args.kind,
      order: args.order,
      updatedAt: Date.now(),
    });
  },
});

export const adminRemove = mutation({
  args: { id: v.id("links"), serviceKey: v.string() },
  handler: async (ctx, args) => {
    assertServiceKey(args.serviceKey);
    await ctx.db.delete(args.id);
  },
});
