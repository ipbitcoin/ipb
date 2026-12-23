# Playground — v1 spec

> Draft for review · 2026-12-16 · `apps/playground` at [playground.institutobitcoin.pt](https://playground.institutobitcoin.pt)

## 1. What it is

A bitcoin sandbox in the browser. Users open faithful copies of real bitcoin apps, set them up, get play coins and send them to each other on a network IPB runs. Mistakes cost nothing: a wrong address, a lost seed or a stuck low-fee transaction becomes a lesson instead of a loss.

Think signet, but centralized: one Convex backend holds the chain, mempool and UTXO set, and mines blocks on a schedule. **Keys and transactions are real; only the network is simulated.**

### v1 goals

- The full loop: create wallet → back up seed → get coins from the faucet → watch the tx in the explorer → confirmation → send to another person → restore the wallet from its seed.
- Apps look and behave like the real ones, so what users learn carries over.
- No sign-up: open the page and play.
- Live: incoming payments and new blocks appear without a refresh.

### Not in v1

- Desktop and hardware wallets, banks, exchanges, Lightning, missions or tutorials (see [§13](#13-later)). Sparrow, Jade Plus, the Blockstream App and Bevolut came after v1 ([§15](#15-built-after-v1)).
- Accounts or sync beyond restoring a seed.
- A real bitcoin network: no P2P, no real proof-of-work, no scripts beyond P2WPKH spends.

## 2. Decisions

| Topic | Decision |
| --- | --- |
| v1 apps | BlueWallet clone, mempool.space clone, IPB-styled faucet and miner, IPB-styled launcher |
| Chain model | Real BIP39/BIP84 keys and real segwit transactions in the browser; chain, mempool and UTXO set simulated in Convex |
| Identity | None. Seeds and app state in localStorage |
| Branding | Open-source apps keep their real name and look. Proprietary apps get a look-alike UI drawn from scratch and a parody name (Revolut → Bevolut) |
| Blocks | Server auto-mines at random intervals, mean ~2 min; browser proof-of-work pulls the next block in |
| Rewards | Pooled: browser miners share subsidy + fees, 100-block coinbase maturity |
| Fees | Real fee market (block size limit, fee-rate ordering, RBF). Real users only by default; admins can turn on synthetic traffic |
| Backend | Separate Convex project, `packages/playground-backend` |
| Addresses | Mainnet format, `bc1q…` |
| Admin | New Playground section in `apps/admin` |
| Layout | Launcher + phone frame + browser windows |
| Languages | PT + EN |
| BlueWallet extras | Multiple wallets, bump fee / cancel (RBF), coin control, camera QR scan |
| Fiat | Real live BTC/EUR and BTC/USD price. Display only, except for the play euros in Bevolut ([§15](#bevolut)) |
| Missions | None in v1 |
| After v1 | Sparrow (desktop), Blockstream Jade Plus simulator, Blockstream App (one app, mobile and desktop layouts), Bevolut (parody bank app); see [§15](#15-built-after-v1) |

## 3. Branding and licenses

- **BlueWallet** is MIT. We may reuse its strings (`loc/pt_pt.json`, `loc/en.json`), icons and images, keeping its license text in the repo and in the clone's About screen.
- **mempool.space** is AGPL-3.0. Rebuild it from scratch by looking at the live site. Do not copy its source, styles, assets or translations: copying would put our code under AGPL obligations.
- **Sparrow** is Apache-2.0. Its strings and icons may be reused, with its license text kept.
- **Blockstream Jade firmware** is MIT. Its screen layouts, flows and English strings are copied verbatim, and its bitmap fonts and glyphs are rendered from the firmware's own atlases (DejaVu Sans and Ubuntu, both under their own free licenses). The license notice appears beside the device, linking its full text (`public/jade/LICENSE.txt`).
- **Blockstream App (Green)** is GPL-3.0. Clean room: the repos may be read to learn screens and behavior, but no code, styles, translation files or images are copied. Its strings are our own, in `blockstream.pt.json` and `blockstream.en.json`.
- **Logos** for Blockstream and Jade come from Blockstream's official media kits and App Store listing, not from the GPL repos' asset folders. They stay trademarks of Blockstream; the playground says it is not affiliated.
- Proprietary apps get parody names and no copied logos or assets.
- Names and logos are trademarks even for open-source projects. Suggestion: tell the BlueWallet and mempool.space teams about the playground before launch and ask for their blessing.
- Every screen makes clear it is the playground ([§10](#10-safety)).

## 4. Experience

### Layout

- **Desktop (≥ 1024 px):** an IPB-styled launcher. BlueWallet opens in a phone frame, mempool.space in a browser-like window with an address bar, and the faucet and miner as small panels. The phone and the browser sit side by side, so users send in BlueWallet and watch the tx land in mempool.space.
- **Mobile:** each app is full screen, with a floating handle back to the launcher.
- **Native-app clones** (BlueWallet) navigate with an in-memory stack, like the real app. Their state is not in the URL.
- **Web-app clones** (mempool.space, faucet) have real URLs: `/mempool/tx/<txid>`, `/mempool/address/<address>`, `/mempool/block/<hash-or-height>`, `/faucet`. A shared link opens the launcher with that window in front.
- BlueWallet's "View in block explorer" opens the mempool.space window at that tx.

### Languages

PT (default) and EN with `@nuxtjs/i18n`, set up as in www. One locale for the whole playground; BlueWallet's Settings → Language changes it, as in the real app.

### First run

1. Landing at `/` (server-rendered, indexed): what the playground is, the safety note, "Começar".
2. Launcher, with a short "start here" text (create a wallet in BlueWallet, then visit the faucet). No missions engine.

## 5. BlueWallet clone

### Screens

- **Wallets home:** carousel of wallet cards (name, balance, latest tx), "Add a wallet", latest transactions across wallets.
- **Add wallet:** name, type Bitcoin (HD SegWit, BIP84, 12 words). Create → seed backup screen with numbered words and "OK, I wrote it down".
- **Import wallet:** type or paste a 12- or 24-word mnemonic, checksum validated, with the real-seed warning ([§10](#10-safety)).
- **Wallet:** balance (tap cycles BTC / sats / fiat; hide balance), transactions with pending and confirmed states, Receive and Send.
- **Receive:** next unused address, QR, copy and share. "Set amount" makes a BIP21 URI and QR.
- **Send:** recipient (paste, scan or BIP21), amount in BTC, sats or fiat, "Use full balance", fee picker (fast / medium / slow / custom sat/vB, with an ETA), coin control from the menu, confirm screen (amount, fee, total) and success screen.
- **Transaction details:** status and confirmations, amount, fee, fee rate, txid, inputs and outputs, memo, "View in block explorer". Unconfirmed outgoing txs get "Bump fee" and "Cancel transaction".
- **Coin control:** UTXOs with amount, address, confirmations and label; select which to spend; freeze and unfreeze.
- **Scanner:** camera QR for BIP21 URIs and plain addresses.
- **Wallet settings:** rename, show seed, show zpub, address list, delete (with confirmation).
- **App settings:** language, currency (EUR, USD), default unit, network ("Playground node"), About (credits, MIT license).

Not in v1: Lightning, vaults and multisig, watch-only, plausible deniability, storage encryption, PSBT, sign and verify message.

### Internals

- BIP39 → BIP32 at `m/84'/0'/0'`: the standard mainnet path, so seeds behave like real ones ([§10](#10-safety)). Receive chain `/0/i`, change chain `/1/i`, gap limit 20.
- Addresses are native segwit `bc1q…` (P2WPKH).
- Sync: the wallet derives addresses up to the gap limit and subscribes to a Convex query for their UTXOs and history, widening the window as addresses get used.
- Builds and signs real segwit v0 transactions in the browser with `@scure/btc-signer` and sends the raw hex to the backend.
- Coin selection: confirmed first, then largest first; change to the next unused change address; change below dust goes to the fee.
- Can spend unconfirmed outputs (own change and incoming), as BlueWallet does.

## 6. mempool.space clone

- **Header:** logo, search (txid, address, block height or hash), network selector showing **Playground** (the real site has mainnet / testnet / signet tabs), language.
- **Dashboard:** projected mempool blocks next to the chain of confirmed blocks, as the familiar block cubes (fee range, median fee, tx count, time). Fee estimates (no priority / low / medium / high). Mempool size and tx count. Latest blocks, latest transactions, recent replacements. BTC price. A "next block" card with ETA and miner boost replaces the difficulty adjustment card.
- **Block:** height, hash, time, size and weight, tx count, total fees, fee span, reward, coinbase outputs (miners paid), paged tx list.
- **Transaction:** status (unconfirmed with ETA, or n confirmations), inputs and outputs with addresses and values, fee, fee rate, vsize, RBF timeline (replaces / replaced by), coinbase maturity, raw hex.
- **Address:** balance, total received and sent, tx history, UTXOs.
- Everything updates live.

Not in v1: mining pool pages, Lightning, graphs, accelerator, docs and API pages.

## 7. Faucet and miner (IPB design)

### Faucet

- Paste an address → the browser solves a small proof-of-work (~2 s, with a progress bar) → the faucet sends a real tx at the medium fee rate, and shows the txid linked to mempool.space.
- Defaults: 100,000 sats a claim; one claim per address an hour and one per device every 10 minutes. Admins change the amount and cooldowns or turn the faucet off.
- Shows the faucet's balance (spendable and immature).
- Spends confirmed UTXOs first. The premine is split into many outputs so claims don't chain unconfirmed change into the ancestor limit.

### Miner

- The user sets a payout address (from BlueWallet) and presses "Minerar".
- A Web Worker grinds shares: `sha256(tipHash ‖ payoutAddress ‖ nonce)` below a share target, calibrated so a mid-range phone finds one in about 5 s. The server checks each share with one hash.
- Each accepted share pulls the next block forward by the share bonus (default 3 s), never to less than the minimum interval (default 20 s) after the last block.
- Shares commit to the current tip. Once a block is found, shares for the old tip are rejected as stale, as in a real pool.
- Shows hashrate, shares accepted and stale, the estimated payout for the current block, and immature and mature rewards.
- Stops when the panel closes or the tab is hidden.

## 8. Chain rules

### Blocks

- Own chain from height 0. Headers use the real 80-byte format; block hashes are `sha256d(header)`, with no real proof-of-work.
- **Schedule:** after each block the server draws the next block time from an exponential distribution (mean 120 s, admin setting). Shares bring it forward ([§7](#miner)). `mining.mineBlock` is scheduled for that time and does nothing if it is not due or mining is paused, so rescheduling stays safe.
- **Template:** mempool txs by fee rate, a child only after its parents, up to the max block vsize (default 1,000,000 vB) and max txs per block (default 1,000, to stay inside Convex's per-mutation write limits). Admins can shrink the vsize limit (down to 30,000 vB) so congestion shows up in a class with few users.
- **Subsidy:** 3.125 BTC (the current mainnet era), halving every 210,000 blocks.

### Rewards

- The coinbase pays subsidy + fees. The faucet cut (default 20%) goes to the faucet wallet. The rest is split pro rata among the shares submitted for this block, one coinbase output per payout address, the way some real pools pay miners in the coinbase. Payouts below dust go to the faucet. No shares means everything goes to the faucet.
- Coinbase outputs mature after **100 blocks** (~3.3 h at 2-min blocks). Until then wallets show them as immature and the backend rejects spends.
- The genesis block premines the faucet (1,000 BTC) and the traffic bot (100 BTC), both exempt from maturity, so the faucet works from the first minute.
- Server wallets (faucet at `m/84'/0'/0'`, bot at `m/84'/0'/1'`) derive from a `SERVER_MNEMONIC` Convex env var and sign under the same rules as everyone else.

### Transactions

- Real serialized segwit v0 transactions: txid, wtxid and vsize as on mainnet.
- **Inputs:** only P2WPKH outputs in the playground UTXO set, confirmed or in the mempool. Each signature is checked against the BIP143 sighash (`@noble/curves`).
- **Outputs:** any valid mainnet address type (P2PKH, P2SH, P2WPKH, P2WSH, P2TR). Coins sent to an address no playground wallet controls (for example a real wallet's address) are lost. That is a lesson, not a bug.
- **Policy:** min relay fee rate 1 sat/vB; Bitcoin Core dust limits (294 sats for P2WPKH, 546 for P2PKH, 540 for P2SH, 330 for P2WSH and P2TR); max tx size 100,000 vB; max 25 unconfirmed ancestors; non-standard outputs rejected. `nLockTime` and `nSequence` are stored but not enforced in v1.
- **Full RBF** (the Bitcoin Core 28 default): a conflicting tx replaces a mempool tx if it pays a higher fee rate and at least the replaced fees plus 1 sat/vB of its own vsize. Replaced txs and their descendants leave the mempool; the explorer keeps them as "replaced". Cancel is a replacement that sends the inputs back to the wallet's own change address.
- Mempool txs expire after 14 days.
- Broadcast errors come back as readable reasons ("fee too low", "already spent", "immature coinbase"), and BlueWallet shows them as the real app would.

### Fee estimates

Derived from the projected blocks: high is the rate for the next block, medium for within 3 blocks, low for within 6, no priority is the min relay rate. ETAs are blocks × the mean interval.

### Synthetic traffic

Off by default. When an admin turns it on, the bot wallet sends txs to its own addresses at a set rate (txs a minute) and fee-rate range, so the mempool fills and fee choice matters. Bot txs follow the same rules and look like any other tx. Bot txs past a mempool cap are evicted oldest first, to bound database growth.

### Price

A Convex cron fetches BTC/EUR and BTC/USD every 5 minutes from a public API (Kraken's public ticker, falling back to CoinGecko). Only the latest value is kept; apps show its age. Display only.

## 9. Architecture

```
apps/playground               Nuxt app, port 3003
packages/playground-backend   Convex project #2: chain, mempool, mining, faucet
  convex/                     schema and functions
  bitcoin/                    pure-TS bitcoin logic shared by the app and Convex:
                              policy, dust, vsize, address and BIP21 parsing, validation
apps/admin                    + Playground section
```

- **Separate Convex project**, with its own dev and prod deployments and deploy key, deployed by a GitHub Action on pushes to `main` that touch `packages/playground-backend`. Keeps public mutations, crons and traffic away from the real site's data and quotas.
- **Browser ↔ Convex over websocket** (`ConvexClient`) for live queries and public mutations. Unlike the other apps, the browser path has no `SERVICE_KEY`; admin functions require `PLAYGROUND_SERVICE_KEY`.
- **Libraries:** `@scure/bip39`, `@scure/bip32`, `@scure/btc-signer`, `@noble/curves`, `@noble/hashes` (audited, pure JS, run in the browser and in Convex). An SVG QR encoder, and `BarcodeDetector` with a WASM polyfill for scanning. `@nuxtjs/i18n`. Tailwind and `@ipb/ui` for the IPB-styled parts.
- **Rendering:** `/` server-rendered for SEO. App routes render in the browser only (`routeRules` with `ssr: false`) and are noindex.
- **Hosting:** Vercel project rooted at `apps/playground`, domain playground.institutobitcoin.pt, Web Analytics on.
- **Scripts:** `dev:playground`, `build:playground` and `dev:playground-backend` in the root `package.json`.
- **Conventions:** as in the rest of the repo (Ultracite lint, no `as` casts).

### Convex functions (sketch)

| Kind | Function | Does |
| --- | --- | --- |
| Query | `chain.status` | Tip, genesis id, next block ETA and boost, mempool summary, fee estimates, price |
| Query | `chain.projectedBlocks`, `chain.recentBlocks` | Explorer dashboard |
| Query | `blocks.get`, `txs.get`, `addresses.get`, `txs.latest` | Explorer pages |
| Query | `wallet.sync({ addresses })` | UTXOs and history for up to 200 addresses |
| Mutation | `txs.broadcast({ hex })` | Validate, add to the mempool, handle RBF; returns the txid or a policy error |
| Mutation | `faucet.claim({ address, deviceId, nonce })` | Check PoW and cooldowns, send coins |
| Mutation | `miner.submitShare({ tipHash, payoutAddress, nonce })` | Check the share, pull the next block in |
| Query | `bank.account({ token })`, `price.chart({ range })` | Bevolut's balances, entries and limits; the price over a day, week, month or year |
| Mutation | `bank.open`, `bank.topUp`, `bank.trade`, `bank.startCheck`, `bank.withdraw` | Bevolut: open an account with PoW, add play euros, buy and sell, prove a wallet, pay out |
| Internal | `mining.mineBlock` | Scheduled; build the template, coinbase, confirm txs |
| Internal | `traffic.tick` | Scheduled while synthetic traffic is on |
| Internal | `price.refresh`, `price.refreshCharts`, `mempool.expire` | Crons |
| Admin | `admin.stats`, `admin.updateSettings`, `admin.mineNow`, `admin.setPaused`, `admin.resetChain` | Behind `PLAYGROUND_SERVICE_KEY` |

### Data model (sketch)

| Table | Holds |
| --- | --- |
| `chainState` | Singleton: tip, genesis id, next block time, paused, settings |
| `blocks` | Height, hash, previous hash, time, tx count, vsize, fees, reward split |
| `transactions` | txid, hex, vsize, fee, fee rate, status (mempool / confirmed / replaced / expired), block height, first seen, replaced by, coinbase and bot flags |
| `outputs` | `txid:vout`, address, value, created height, coinbase flag, spent by (mempool or confirmed) |
| `balances` | Unspent sats at each of the server's own addresses, kept as they move |
| `addressTxs` | Address ↔ txid index, for history |
| `shares` | Tip hash, payout address, nonce, time |
| `faucetClaims` | Address, device id, time |
| `prices` | Currency, value, fetched at |
| `priceCharts` | One document per range: start, step and closing prices |
| `bankAccounts` | Hash of the account's token, deposit address, play euros, wallets proven, check under way |
| `bankDeposits` | Payments to Bevolut's accounts: booked when they arrive, credited when they confirm (a coinbase, when it matures) |
| `bankEntries` | Bevolut's books: top-ups, trades and withdrawals (refunded or not), in cents and sats |

Live queries read small precomputed documents (mempool summary, projected blocks, fee estimates) that broadcasts and blocks keep up to date, not full table scans, so many subscribers stay cheap.

### localStorage

One versioned key, `ipb-playground:v1`:

- Wallets: id, label, mnemonic, created at, used address indexes, frozen UTXOs, labels and memos
- BlueWallet settings: unit, currency, hidden balances
- Locale
- Device id: random, used only for faucet and miner limits
- Bevolut: the account's token (the only way back into it), hidden balances
- Miner payout address
- Last seen genesis id, to detect a chain reset

Seeds are stored in plaintext. BlueWallet's optional storage encryption is later.

## 10. Safety

- **Seeds never leave the browser.** The backend only sees addresses, signatures and raw transactions.
- **Real-format addresses.** Playground addresses are mainnet `bc1q…` addresses on the standard path. If someone sends real BTC to one, importing that seed into a real wallet recovers it; the FAQ explains how. Playground seeds must never hold real funds: a website generated and stored them.
- **Real-seed warning** on every restore screen: BlueWallet's import, Sparrow's keystore, Jade's Restore Wallet (beside the device, since Jade's own screen stays English) and the Blockstream App's restore.
- **Always-visible playground marker:** outside the phone and browser frames on desktop, a slim strip on mobile. mempool.space shows the Playground network.
- **App routes:** strict CSP and no third-party scripts, since an XSS could read seeds from localStorage.
- **Abuse limits:** PoW on faucet claims and shares, cooldowns per address and per device, a Convex rate limiter on broadcasts and on Bevolut, tx size and ancestor limits, bot traffic caps.
- **Chain reset** (admin only) creates a new genesis. Wallets notice the new genesis id and show "A rede foi reiniciada": balances drop to zero, seeds stay valid.

## 11. Admin: `apps/admin` → Playground

- **Status:** height, next block ETA, mempool size, txs today, active addresses (24 h), faucet balance (spendable and immature), shares this round.
- **Mining:** pause and resume, mine a block now, mean interval, min interval, share bonus, share target, max block vsize and txs.
- **Faucet:** on or off, amount, cooldowns, faucet cut of the block reward.
- **Synthetic traffic:** on or off, txs a minute, fee-rate range.
- **Bevolut:** freeze withdrawals, play euros a day.
- **Danger zone:** reset chain, with typed confirmation.
- **Env:** `PLAYGROUND_CONVEX_URL`, `PLAYGROUND_SERVICE_KEY`.

## 12. Milestones

0. **Spikes:** `@scure/btc-signer` parsing and `@noble/curves` checks inside the Convex runtime; Web Worker hashrate on a low-end phone; `ConvexClient` in Nuxt on `ssr: false` routes.
1. **Backend core:** schema, shared bitcoin module, genesis and premine, broadcast with full validation and RBF, mining schedule, template and coinbase, faucet, price cron. Unit tests for validation, policy and mining.
2. **mempool.space clone:** read-only, live.
3. **BlueWallet core:** create, back up and import; receive, send, history, tx details, settings, i18n.
4. **BlueWallet extras:** multiple wallets, bump fee and cancel, coin control, camera QR.
5. **Shell:** launcher and windows at the site root, faucet, miner.
6. **Admin section** and synthetic traffic.
7. **Deploy:** Convex project, deploy key and GitHub Action, Vercel project and domain, README.

## 13. Later

- **A parody exchange:** an order book instead of Bevolut's fixed price, with a play SEPA transfer in. Same guardrails as [Bevolut](#bevolut).
- **Bevolut features shown but left out:** transfers, cards, stocks and points. Each tab says so.
- **Lightning wallets** (e.g. Phoenix, Apache-2.0).
- **More Jade models** (Jade Classic, Jade Core): the device body and buttons are separate from the screens, so another model is a new body and a button map.
- **Jade features shown but disabled:** Liquid, Genuine Check, Duress PIN, firmware update, multisig registration, BIP85, JadeLink. **Blockstream App:** Liquid, Lightning, swaps, 2FA and multisig, buy, biometrics, Tor, custom node.
- **Missions:** a checklist first, guided tutorials after.
- **Classroom mode:** an instructor opens a room and students join with a code. The instructor airdrops coins, sets congestion and sees who did what. Fits IPB trainings.
- **Scam simulations:** fake "support" asking for the seed, clipboard address swaps.
- **Solo-mining lottery:** a share that also meets a much harder target finds the block outright.
- PWA install, storage encryption, export and import of playground state, multisig, CPFP UI, difficulty and halving events.

## 14. Defaults to confirm

Picked without discussion; change before building:

- **Faucet:** 100,000 sats a claim; one claim per address an hour and one per device every 10 min; ~2 s PoW.
- **Rewards:** faucet cut 20%; premine 1,000 BTC to the faucet and 100 BTC to the bot, split into many outputs.
- **Mining:** share bonus 3 s; min interval 20 s; share target ≈ 5 s on a mid-range phone; max 1,000 txs a block.
- **Real transaction serialization** instead of a simpler signed-intent format. The extra cost with `@scure/btc-signer` is small, and it gives real txids, vsize and raw hex, plus PSBTs for Sparrow later. If spike 0 fails, fall back to signed intents.
- **Mempool expiry** 14 days; the chain persists until an admin resets it.
- **Currencies** EUR and USD.
- **Port** 3003.

## 15. Built after v1

### Sparrow (desktop)

A desktop window: create or restore a BIP84 wallet, or add a hardware keystore (Jade over USB, or any airgapped signer by QR). UTXOs, coin control, PSBT send, sign and broadcast, bump fee. English UI, as Sparrow ships.

### Blockstream Jade Plus

- **Device:** an SVG and CSS aluminium body in five case colors, with the 1.9" screen drawn at its real 320 × 170 pixels and the device scaled to fit. Two top buttons (previous and next, both together select), the front select button, power on the bottom edge and a USB-C port. Clickable; ←, →, Enter and Space work while it has focus.
- **Screens** follow the MIT firmware: one activity at a time, its fonts and glyphs, its strings verbatim. Jade's UI stays English; the hints around it are translated.
- **Flows:** setup (Begin or Advanced: 12 or 24 words, BIP39 passphrase, SeedQR export), create with backup and word check, restore by keyboard or index number with the final word calculated, connection choice (USB, Bluetooth, QR), a 6-digit PIN entered twice. The seed reaches storage only once the PIN is set.
- **PIN server, simulated:** the seed is sealed with a key the host (Sparrow or the Blockstream App) holds; in QR mode the exchange goes through `jade-pin` QR codes. **Three wrong PINs wipe the wallet**, and the desk explains why the backup matters more than the device.
- **QR mode:** QR PIN unlock or SeedQR (temporary wallet), xpub export (animated `crypto-account`), scan a PSBT to review outputs, change and fee and show the signed PSBT, scan an address to verify it is the wallet's own.
- **BC-UR** for `crypto-account`, `crypto-hdkey`, `crypto-output`, `crypto-psbt`, `bytes` and `jade-pin`, implemented in `utils/ur.ts`.

### Blockstream App

- One app id, two layouts over the same state: mobile (phone frame) and desktop (window). The user picks on first open and can switch; phones always get mobile.
- Single-sig BIP84 only. Onboarding (create with backup and check, restore with the real-seed warning), a 6-digit app PIN that seals the seed, home, receive, send, transaction details, coin control and settings (unit, currency, hide balance, show recovery phrase, change PIN).
- Jade: Bluetooth on mobile, USB on desktop, or QR. Pairing makes a watch-only wallet that signs on the device.

### Bevolut

A parody of a bank app that sells bitcoin, in a phone frame. The lesson: a balance is not bitcoin until it is withdrawn.

- **Guardrails:** parody name, own logo and icons, no copied assets, no login, card or document fields, "Banco a brincar" always on screen, noindex, and an IBAN whose checksum fails on purpose.
- **Account:** opened with one tap and a little proof of work. A random token in the browser is the only way in; the backend keeps its hash.
- **Money:** play euros up to a daily limit (€10,000 by default). Buy and sell at the live price.
- **Costs:** 1.49% a trade, at least €1.49, as Revolut's free plan publishes; the 0.5% spread and the €0.99 withdrawal fee are the playground's own. The review shows market price, Bevolut's price, spread, fee and the total cost.
- **Bitcoin in:** each account has its own address, whose key the bank holds. A deposit shows as pending when it arrives and joins the balance after one confirmation, or when it matures if it was mined.
- **Bitcoin out:** a real playground transaction from the bank's wallet, which the faucet fills. If it is ever dropped from the mempool, the account is refunded.
- **Ownership check:** above €1,000, as EU rules ask, the user first pays a small exact amount to their Bevolut address. The amount alone passes the check, from whichever wallet; the app says that a real bank also looks at the address it comes from.
- **Frozen withdrawals:** an admin switch. Buying and selling still work, withdrawing does not, and the app explains what that means.
- **Chain reset** wipes the accounts; the app opens a new one and says so.

### Pairing within one page

- Every QR code on screen is visible to the other apps' cameras, with a viewfinder and a choice when several are shown; a real camera still works.
- USB and Bluetooth are a virtual link to one host at a time. The host acts as Jade's PIN server. The link lives in app singletons, so pairing survives switching apps on a phone.
