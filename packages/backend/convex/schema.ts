import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import type { Validator } from "convex/values";

import {
  ideaPlatform,
  ideaStatus,
  labelColor,
  linkIcon,
  linkKind,
  taskStatus,
} from "./lib";

// Localized string pair: one Convex document holds both locales.
const localized = <T extends Validator<unknown, "required", string>>(t: T) =>
  v.object({ en: t, pt: t });

const loc = localized(v.string());
const locOpt = v.object({
  en: v.optional(v.string()),
  pt: v.optional(v.string()),
});

export default defineSchema({
  articles: defineTable({
    audioKey: v.optional(locOpt), // R2 keys (audio/mp4) — narration differs per locale
    authorIds: v.array(v.id("authors")),
    categoryId: v.optional(v.id("categories")),
    // Retired: bodies moved to articleContents. Kept only until
    // articles:migrateContent has run on every deployment.
    content: v.optional(loc),
    createdAt: v.number(), // preserved from Strapi for sorting/RSS
    mainImageKey: v.string(), // R2 key
    published: v.boolean(),
    publishedAt: v.optional(v.number()),
    readTime: v.number(),
    slug: loc, // unique per locale — enforced in mutations
    importId: v.optional(v.string()),
    title: loc,
    updatedAt: v.number(),
  })
    .index("by_slug_pt", ["slug.pt"])
    .index("by_slug_en", ["slug.en"])
    .index("by_published_created", ["published", "createdAt"])
    .index("by_category", ["categoryId"]),

  // Article bodies (markdown), apart from `articles` so list queries, which
  // read every published article, don't pay for the bodies they never show.
  articleContents: defineTable({
    articleId: v.id("articles"),
    content: loc,
  }).index("by_article", ["articleId"]),

  authors: defineTable({
    description: locOpt,
    linkedin: v.optional(v.string()),
    name: v.string(),
    pictureKey: v.string(),
    published: v.boolean(),
    slug: v.string(), // materialized nameToSlug(name)
    importId: v.optional(v.string()),
  }).index("by_slug", ["slug"]),

  categories: defineTable({
    name: loc,
    slug: loc,
    importId: v.optional(v.string()),
    type: v.union(
      v.literal("research"),
      v.literal("education"),
      v.literal("news")
    ),
  })
    .index("by_type", ["type"])
    .index("by_slug_pt", ["slug.pt"])
    .index("by_slug_en", ["slug.en"]),

  teamMembers: defineTable({
    description: loc,
    linkedin: v.optional(v.string()),
    name: v.string(),
    nostr: v.optional(v.string()),
    order: v.number(),
    pictureKey: v.string(),
    published: v.boolean(),
    role: loc,
    importId: v.optional(v.string()),
  }).index("by_order", ["order"]),

  values: defineTable({
    description: loc,
    order: v.number(),
    published: v.boolean(),
    importId: v.optional(v.string()),
    title: loc,
  }).index("by_order", ["order"]),

  partners: defineTable({
    link: v.optional(v.string()),
    logoKey: v.string(),
    name: v.string(),
    order: v.number(),
    published: v.boolean(),
    importId: v.optional(v.string()),
  }).index("by_order", ["order"]),

  faqs: defineTable({
    answer: loc,
    order: v.number(),
    published: v.boolean(),
    question: loc,
    importId: v.optional(v.string()),
  }).index("by_order", ["order"]),

  docs: defineTable({
    description: locOpt,
    documentKey: loc, // file may differ per locale
    order: v.number(),
    published: v.boolean(),
    importId: v.optional(v.string()),
    title: loc,
  }).index("by_order", ["order"]),

  books: defineTable({
    active: v.boolean(),
    author: loc,
    coverKey: v.optional(v.string()),
    description: locOpt,
    pages: v.optional(v.number()),
    published: v.boolean(),
    publisherId: v.optional(v.id("publishers")),
    importId: v.optional(v.string()),
    title: loc,
    url: v.optional(v.string()),
    year: v.optional(v.number()),
  }).index("by_active", ["active"]),

  publishers: defineTable({
    description: v.optional(v.string()),
    name: v.string(),
    slug: v.string(),
    importId: v.optional(v.string()),
    website: v.optional(v.string()),
  }).index("by_slug", ["slug"]),

  trainings: defineTable({
    active: v.boolean(),
    endDate: v.optional(v.string()),
    location: loc,
    locationUrl: v.optional(v.string()),
    published: v.boolean(),
    startDate: v.string(), // ISO datetime
    stock: v.number(),
    stockLeft: v.number(),
    importId: v.optional(v.string()),
  }).index("by_active", ["active"]),

  enrollments: defineTable({
    birthday: v.string(),
    boughtBitcoin: v.optional(v.boolean()),
    email: v.string(),
    expectations: v.optional(v.string()),
    hasExposure: v.optional(v.boolean()),
    hasSelfCustody: v.optional(v.boolean()),
    invoice: v.optional(v.string()),
    memberLayer: v.optional(v.union(v.literal(1), v.literal(2))),
    name: v.string(),
    nif: v.optional(v.string()),
    orderId: v.string(),
    participatedWorkshop: v.optional(v.boolean()),
    paymentStatus: v.union(
      v.literal("pending"),
      v.literal("paid"),
      v.literal("failed")
    ),
    phone: v.optional(v.string()),
    importId: v.optional(v.string()),
    stripeId: v.optional(v.string()),
    trainingId: v.id("trainings"),
    value: v.number(),
  })
    .index("by_stripe_id", ["stripeId"])
    .index("by_training", ["trainingId"]),

  members: defineTable({
    address: v.optional(v.string()),
    birthday: v.optional(v.string()),
    citizenCardNumber: v.optional(v.string()),
    email: v.string(),
    fiscalNumber: v.optional(v.string()),
    // Membership layer (1 = participant, 2 = ambassador). Unset on legacy rows:
    // see layerOfMember() in pricing.ts.
    layer: v.optional(v.union(v.literal(1), v.literal(2))),
    name: v.string(),
    paymentPlan: v.union(v.literal("yearly"), v.literal("monthly")),
    // Subscriptions a newer checkout replaced, still to cancel in Stripe; each
    // is removed once Stripe confirms (see members.activate).
    cancelSubscriptionIds: v.optional(v.array(v.string())),
    // Stripe `created` (seconds) of the newest checkout applied, so a
    // redelivered older checkout event can't undo a newer one.
    lastCheckoutAt: v.optional(v.number()),
    paymentStatus: v.union(
      v.literal("pending"),
      v.literal("active"),
      v.literal("expired"),
      v.literal("cancelled")
    ),
    importId: v.optional(v.string()),
    stripeCustomerId: v.optional(v.string()),
    stripeSubscriptionId: v.optional(v.string()),
    // Set in the admin, to know who each member is internally.
    notes: v.optional(v.string()),
    telegram: v.optional(v.string()),
    whatsapp: v.optional(v.string()),
  })
    .index("by_email", ["email"])
    .index("by_subscription", ["stripeSubscriptionId"])
    .index("by_fiscal_number", ["fiscalNumber"]),

  // One-time email codes proving someone owns a member's email (course discount).
  memberVerifications: defineTable({
    attempts: v.number(),
    codeExpiresAt: v.number(),
    codeHash: v.string(),
    email: v.string(), // lowercased
    sentAt: v.array(v.number()),
    tokenExpiresAt: v.optional(v.number()),
    tokenHash: v.optional(v.string()),
  })
    .index("by_email", ["email"])
    .index("by_token_hash", ["tokenHash"]),

  newsletters: defineTable({
    email: v.string(),
    name: v.optional(v.string()),
    importId: v.optional(v.string()),
  }).index("by_email", ["email"]),

  // Retired: categories became colored labels (ideaLabels). Kept only until
  // ideaLabels:migrateFromCategories has run on every deployment.
  ideaCategories: defineTable({
    name: v.string(),
  }),

  ideaLabels: defineTable({
    color: labelColor,
    name: v.string(),
  }).index("by_name", ["name"]),

  socialMediaIdeas: defineTable({
    // Retired with ideaCategories; see ideaLabels:migrateFromCategories.
    categoryId: v.optional(v.id("ideaCategories")),
    createdAt: v.number(),
    description: v.string(),
    // Optional only until the migration has given every idea a list.
    labelIds: v.optional(v.array(v.id("ideaLabels"))),
    order: v.number(), // position within the status column
    platforms: v.array(ideaPlatform),
    status: ideaStatus,
    title: v.string(),
    updatedAt: v.number(),
  }).index("by_status_order", ["status", "order"]),

  taskCategories: defineTable({
    color: labelColor,
    name: v.string(),
  }).index("by_name", ["name"]),

  tasks: defineTable({
    assigneeId: v.optional(v.id("adminUsers")),
    // Unset on tasks from before categories, read as none.
    categoryIds: v.optional(v.array(v.id("taskCategories"))),
    createdAt: v.number(),
    description: v.optional(v.string()),
    dueDate: v.optional(v.string()), // ISO date "YYYY-MM-DD"
    order: v.number(), // position within the status column
    status: taskStatus,
    title: v.string(),
    updatedAt: v.number(),
  }).index("by_status_order", ["status", "order"]),

  // Admin app accounts. Rows are created by hand in the Convex dashboard
  // (invite-only); the password hash is set on first login.
  adminUsers: defineTable({
    active: v.boolean(),
    avatarKey: v.optional(v.string()),
    email: v.string(),
    name: v.optional(v.string()),
    passwordHash: v.optional(v.string()),
    username: v.optional(v.string()),
  })
    .index("by_email", ["email"])
    .index("by_username", ["username"]),

  // AI apps (MCP clients) registered with the admin's OAuth server. See
  // oauth.ts.
  oauthClients: defineTable({
    auth: v.union(
      v.literal("none"),
      v.literal("client_secret_post"),
      v.literal("client_secret_basic")
    ),
    clientId: v.string(),
    // When an admin first connected it; never-connected apps are cleaned up.
    connectedAt: v.optional(v.number()),
    name: v.string(),
    redirectUris: v.array(v.string()),
    secretHash: v.optional(v.string()),
  })
    .index("by_client_id", ["clientId"])
    .index("by_connected", ["connectedAt"]),

  // An app asking to connect: waits for an admin to agree, then for the app
  // to trade the one-time code for tokens. Only the code's hash is kept.
  oauthRequests: defineTable({
    approval: v.optional(
      v.object({ adminId: v.id("adminUsers"), write: v.boolean() })
    ),
    clientId: v.string(),
    codeChallenge: v.string(), // PKCE, S256
    codeHash: v.optional(v.string()),
    expiresAt: v.number(),
    redirectUri: v.string(),
    state: v.optional(v.string()),
  })
    .index("by_code", ["codeHash"])
    .index("by_expires", ["expiresAt"]),

  // An app an admin connected; it acts as them over MCP.
  mcpGrants: defineTable({
    adminId: v.id("adminUsers"),
    clientId: v.string(),
    clientName: v.string(),
    clientSite: v.string(), // where it sent the admin back to, as shown
    lastUsedAt: v.optional(v.number()),
    write: v.boolean(),
  })
    .index("by_admin", ["adminId"])
    .index("by_client", ["clientId"]),

  // links.institutobitcoin.pt, in page order within each kind.
  links: defineTable({
    clicks: v.number(),
    endsAt: v.optional(v.number()), // hidden from this moment on (ms)
    icon: v.optional(linkIcon),
    imageKey: v.optional(v.string()), // R2 key; wins over the icon
    kind: linkKind,
    order: v.number(),
    published: v.boolean(),
    startsAt: v.optional(v.number()), // shown from this moment on (ms)
    subtitle: v.optional(v.string()),
    title: v.string(),
    updatedAt: v.number(),
    url: v.string(),
  }).index("by_kind_order", ["kind", "order"]),

  // A grant's tokens, by the SHA-256 of each; the tokens themselves aren't kept.
  mcpTokens: defineTable({
    expiresAt: v.number(),
    grantId: v.id("mcpGrants"),
    hash: v.string(),
    kind: v.union(v.literal("access"), v.literal("refresh")),
    usedAt: v.optional(v.number()), // a refresh token, once traded
  })
    .index("by_hash", ["hash"])
    .index("by_grant", ["grantId"])
    .index("by_expires", ["expiresAt"]),
});
