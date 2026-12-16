![Instituto Português de Bitcoin banner](assets/banner.png)

<div align="center">
<h1>institutobitcoin.pt</h1>
<p>Website, admin, links page and bitcoin playground for the Instituto Português de Bitcoin</p>
</div>

A Bun-workspaces monorepo of four Nuxt apps on Convex, with media on Cloudflare R2. The playground runs on its own Convex deployment.

| Path | What |
| --- | --- |
| `apps/www` | Public site, port 3000. Fully server-rendered from Convex for SEO. Payments through Stripe and OpenNode. |
| `apps/admin` | Admin, port 3001. CRUD over every collection, media uploads to R2, invite-only accounts, and an MCP server at `/mcp` for AI apps. |
| `apps/links` | [links.institutobitcoin.pt](https://links.institutobitcoin.pt), port 3002. A link-in-bio page that ships no JavaScript, cached at the edge for 60 s. `/go/<id>` counts a click and redirects. |
| `apps/playground` | [playground.institutobitcoin.pt](https://playground.institutobitcoin.pt), port 3003. Practice bitcoin on a play network: BlueWallet and mempool copies, a faucet and a browser miner. Wallets live in localStorage. |
| `packages/backend` | `@ipb/backend`: Convex schema and functions, R2 and Resend components. |
| `packages/playground-backend` | `@ipb/playground-backend`: the play network on its own Convex project. Validates and mines real signed transactions. See [PLAYGROUND_SPEC.md](PLAYGROUND_SPEC.md). |
| `packages/ui` | `@ipb/ui`: shared Nuxt layer with components, icons and Tailwind theme tokens. |

## Getting started

### Requirements

- [Bun](https://bun.sh) 1.3+ and [Node](https://nodejs.org/) (Bun installs, Node runs Nuxt)
- A [Convex](https://convex.dev) project
- A [Cloudflare R2](https://developers.cloudflare.com/r2/) bucket, for media
- Optionally, a [Resend](https://resend.com) key for email, and [Stripe](https://stripe.com) and [OpenNode](https://opennode.com) keys for payments

### 1. Install

```bash
bun install
```

### 2. Connect Convex

```bash
bun run dev:backend
```

Pick the Convex project and leave it running. It pushes functions on every save and writes `CONVEX_URL` to `packages/backend/.env.local`.

### 3. Set Convex env vars

```bash
npx convex env set SERVICE_KEY xxxxx     # shared secret, also set in each app
npx convex env set CDN_HOST xxxxx        # public host of the R2 bucket
npx convex env set R2_TOKEN xxxxx
npx convex env set R2_ACCESS_KEY_ID xxxxx
npx convex env set R2_SECRET_ACCESS_KEY xxxxx
npx convex env set R2_ENDPOINT xxxxx
npx convex env set R2_BUCKET xxxxx
npx convex env set RESEND_API_KEY xxxxx  # optional
npx convex env set EMAIL_FROM xxxxx      # optional
```

Run them from `packages/backend`. Without `RESEND_API_KEY` no email is sent, and the www dev server returns verification codes instead. `EMAIL_FROM` defaults to `IPB <no-reply@institutobitcoin.pt>`.

### 4. Configure the apps

Copy each app's `.env.example` to `.env.local` and fill it in. `CONVEX_URL` and `SERVICE_KEY` match the values above.

### 5. Run

```bash
bun run dev:www      # http://localhost:3000
bun run dev:admin    # http://localhost:3001
bun run dev:links    # http://localhost:3002
bun run dev:playground  # http://localhost:3003
```

Admin accounts are invite-only: add a row to the `adminUsers` table in the Convex dashboard (`{ email, active: true }`). The invitee sets a password on first login. Set `active: false` or delete the row to revoke access.

### Checks

```bash
bun run lint         # oxlint and oxfmt, through ultracite
bun run format       # the same, fixing what it can
bun run build        # build every app
```

### Playground

The playground has its own Convex project. From `packages/playground-backend`:

```bash
bun run dev                                   # pick or create the playground project
npx convex env set WALLET_SECRET xxxxx        # seeds the faucet and bot keys; changing it orphans their coins
npx convex env set SERVICE_KEY xxxxx          # for apps/admin's Playground screen
npx convex run chain:init                     # mines the genesis block now, instead of waiting a minute
```

Put the deployment URL in `apps/playground/.env.local` as `CONVEX_URL`, and in `apps/admin/.env.local` as `PLAYGROUND_CONVEX_URL` with `PLAYGROUND_SERVICE_KEY`. Admins tune block times, the faucet, the miner and synthetic traffic, and can reset the chain, from the admin's Playground screen.

## Data model

- One Convex document per entry, with localized fields as `{ pt, en }` pairs. Public queries take a `locale` and return flattened objects with absolute CDN URLs.
- Documents store the R2 key of each file. URLs are `https://$CDN_HOST/<key>`.
- Drafts are `published: false`. Public queries hide them; the admin sees everything.

## Deploying

Convex deploys from GitHub Actions on pushes to `main` that touch `packages/backend`, using the `CONVEX_DEPLOY_KEY` secret, or `packages/playground-backend`, using `PLAYGROUND_CONVEX_DEPLOY_KEY`. Vercel never runs `convex deploy`, so push backend changes before app changes that depend on them.

Each app is its own Vercel project, rooted at its folder with "Include source files outside of Root Directory" on and env vars from its `.env.example`:

- **www**: `institutobitcoin.pt`, with `CONVEX_URL` set to the production deployment
- **admin**: `admin.institutobitcoin.pt`, noindex
- **links**: `links.institutobitcoin.pt`, with Web Analytics on for pageviews
- **playground**: `playground.institutobitcoin.pt`, with `CONVEX_URL` set to the playground's production deployment

There are two Convex deployments (dev and prod) and two R2 buckets: `ipbitcoin-media-dev` on its `r2.dev` URL and `ipbitcoin-media` on `cdn.institutobitcoin.pt`.

## Tech stack

- [Nuxt](https://nuxt.com/) on [Vue](https://vuejs.org/) — the apps
- [Convex](https://convex.dev) — database and server functions
- [Convex R2 component](https://www.convex.dev/components/cloudflare-r2) — media on Cloudflare R2
- [Convex Resend component](https://www.convex.dev/components/resend) — email
- [nuxt-auth-utils](https://github.com/atinux/nuxt-auth-utils) — admin sessions
- [Tailwind CSS](https://tailwindcss.com/) and [Reka UI](https://reka-ui.com/) — styling and components
- [Nuxt i18n](https://i18n.nuxtjs.org/) and [Nuxt SEO](https://nuxtseo.com/) — locales and SEO
- [Stripe](https://stripe.com) and [OpenNode](https://opennode.com) — payments and Bitcoin donations
- [Vercel](https://vercel.com) — hosting
- [Bun](https://bun.sh) and [Ultracite](https://www.ultracite.ai/) — workspaces and lint

### Deploy: 13
