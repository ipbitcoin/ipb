import { v } from "convex/values";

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
  args: {},
  handler: async (ctx) => {
    // Queries run on a fixed clock per call: fine for a page cached ~1 min.
    const now = Date.now();
    const links = await allInOrder(ctx);
    return links
      .filter((link) => isLive(link, now))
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

/**
 * Counts a visit through links.institutobitcoin.pt/go/<id> and returns where
 * it goes; null for an id that isn't a live link.
 */
export const click = mutation({
  args: { id: v.string() },
  handler: async (ctx, args) => {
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

interface LinkInput {
  endsAt?: number;
  imageKey?: string;
  startsAt?: number;
  subtitle?: string;
  title: string;
  url: string;
}

/** Trims the text, drops empty optionals and rejects what can't be shown. */
function clean<T extends LinkInput>(fields: T): T {
  const title = fields.title.trim();
  const url = fields.url.trim();
  const subtitle = fields.subtitle?.trim() || undefined;
  const imageKey = fields.imageKey || undefined;
  if (!title) {
    throw new Error("O título é obrigatório.");
  }
  if (!isLinkUrl(url)) {
    throw new Error("URL inválido: use https://…, mailto:… ou tel:…");
  }
  if (
    fields.startsAt !== undefined &&
    fields.endsAt !== undefined &&
    fields.endsAt <= fields.startsAt
  ) {
    throw new Error("O fim tem de ser depois do início.");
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
    if (!id) {
      throw new Error("Link not found");
    }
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
