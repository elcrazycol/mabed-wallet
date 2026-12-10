<p align="center"><img src="assets/mbd-logo.png" width="88" alt="Mabed"></p>

# Mabed Wallet

[![ci](https://github.com/elcrazycol/mabed-wallet/actions/workflows/ci.yml/badge.svg)](https://github.com/elcrazycol/mabed-wallet/actions/workflows/ci.yml)
[![license](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

A small PWA wallet for the Mabed network: human accounts without a seed phrase,
on-chain `@names`, QR payment links and a human-readable history.

**Live testnet:** <https://wallet.87-232-123-210.sslip.io>

This repository is intentionally separate from the chain. The chain owns
consensus, accounts, assets and names; the wallet owns the consumer experience.
It consumes `mabed-sdk` and never contains protocol code.

- **Status:** Phase 5 vertical slice, running on the public testnet and against
  a local devnet. On-chain guardian policy, recovery-file checks, the one-time
  24-word phrase reveal, guardian recovery with signed approval links,
  subscriptions, dynamic gas, fee assets and sponsored fees are in.
- **Stack:** React 19, Vite, TypeScript, native Web Crypto/IndexedDB, CSS tokens.
- **No UI kit.** Cobalt and porcelain, Inter, one bold balance card with four
  round actions, and quiet white surfaces around it.
- **Next:** push notifications, payee-side subscriptions, P-256 passkey
  signatures and a native Android app.

## Run it

The wallet expects a running devnet, indexer and faucet.

```bash
# terminal 1 — chain
cd ../maybeblockchain
make dev

# terminal 2 — history and live events
make indexer

# terminal 3 — testnet money
make faucet

# terminal 4 — wallet
cd ../mabed-wallet
pnpm install
pnpm dev            # http://localhost:5174
```

`make dev` creates the default accounts used by the examples. The wallet's
first-run flow creates a fresh account, requests 1 test MBD from the faucet,
creates the protocol account and lets you claim a `@name`.

On a browser without a platform authenticator the wallet shows a dev-only
“unlock without biometrics” path. In production, set `VITE_ALLOW_INSECURE_UNLOCK`
to `0` (it is false in a production build unless explicitly enabled).

The wallet consumes the published `mabed-sdk` package (`^0.1.1`). The SDK is
not part of this repository by design; publish it from
`../maybeblockchain/sdk-ts` when its API changes.

## End-to-end tests

The suite needs a running devnet, indexer and faucet. It creates a fresh wallet,
sends a sponsored transfer, opens its receipt, switches the sponsor off, sends
again and pays an invoice created by the demo customer.

```bash
pnpm test:e2e
```

Playwright reuses an already running `pnpm dev` server. If the faucet cooldown
is active, the first onboarding step waits and retries.

## QR, links and the scanner

The wallet shows QR codes with clean path links:

```text
https://wallet.example/send?to=mbd1…&amount=0.001&memo=coffee
https://wallet.example/pay/pi_…
```

On load these are rewritten into the hash router, so the same URL works as a
normal web link and as a universal-link target. Existing `#/send` and `#/pay`
links keep working. `mbd:` and `web+mbd:` links are parsed too when they arrive
from a native wrapper or are pasted/scanned into the wallet.

The scanner is available from the top header, the sidebar and the recipient
field in Send. It uses the rear camera, decodes with `jsQR`, and understands
addresses, `@names`, `mbd:` links, invoice links and plain web links. If camera
access is unavailable, the same screen accepts a pasted link.

A real `mbd:` OS association needs the native Android app and its intent
filters; the PWA uses path-based universal links.

## Environment

Copy `.env.example` to `.env` if you need non-default endpoints.

| Variable | Default | Meaning |
|---|---|---|
| `VITE_RPC_URL` | `http://127.0.0.1:26657` | CometBFT RPC |
| `VITE_INDEXER_URL` | `http://127.0.0.1:8088` | history, live events |
| `VITE_FAUCET_URL` | `http://127.0.0.1:8090` | devnet faucet |
| `VITE_CHAIN_ID` | `mabed-devnet-1` | label and network guard |
| `VITE_FAUCET_ENABLED` | `true` | show the devnet top-up |
| `VITE_ALLOW_INSECURE_UNLOCK` | dev only | local escape hatch without biometrics |
| `VITE_RP_ID` | current hostname | WebAuthn RP ID |
| `VITE_WALLET_ORIGIN` | current origin | QR/share links |

WebAuthn needs a stable HTTPS origin. `localhost` works for development. Before
deploying, set `VITE_RP_ID` to the parent domain (for example `mabed.xyz`) and
`VITE_WALLET_ORIGIN` to the public wallet origin.

## What is implemented

- First-run onboarding: key generation, biometric registration, faucet top-up,
  protocol account creation, optional `@name` claim.
- Unlock with Face ID / Touch ID / fingerprint; auto-lock after five minutes.
- Home: balance in a selectable asset, asset list, recent history, three actions.
- Send: address, `@name`, contact or QR target; amount, memo, review, status.
- Receive: address QR, share link, request with an amount.
- Request: an instant on-chain invoice with TTL, QR and share link. The payment
  lands on the payee's balance immediately; held intents remain for merchant
  and escrow flows.
- Pay: invoice screen for payer and payee. Instant invoices settle on payment;
  held intents still support settle/refund/cancel.
- Subscriptions: consumer mandates with a per-period limit, billing period,
  duration, charge history and one-tap revoke. New charges arrive as a quiet
  in-app notice; the payee pulls, the wallet never auto-debits by itself.
- People: on-chain `@name` search, local contacts, recent counterparties.
- History: indexer-backed transfers and intents, grouped by day, no fee noise.
- Recovery: passphrase-encrypted recovery file, local check of a file and its
  password, and a guided one-time 24-word reveal during account creation.
- Trusted people (guardians in protocol terms): 2–5 addresses, a signature
  threshold and a timelock, stored on-chain, plus recovery approval links that
  work from a new device.
- Settings: profile, payments, network, RU/EN, light/dark/system, recovery,
  reset.
- PWA manifest and service worker; desktop sidebar and a compact mobile header
  with scan, account and settings actions (no bottom tab bar).

## Architecture

```
src/
  core/
    config.ts       runtime endpoints and storage keys
    format.ts       base units, addresses, dates
    vault.ts        IndexedDB vault, AES-GCM, recovery file
    webauthn.ts     platform passkey registration and assertion
    chain.ts        SDK connection, balances, names, payments
    history.ts      indexer projections and module-transfer filtering
    links.ts        mbd: URIs, web links, QR/share helpers
    recovery.ts     guardian request/approval/draft encoding
    subscriptions.ts mandates, charges and charge-notification bookkeeping
    base64.ts       byte/base64url helpers
  state/
    wallet.tsx      phase machine, vault unlock, balances, actions
    contacts.ts     local contact book
    theme.tsx       system/light/dark
    toast.tsx       transient messages
  i18n/             ru/en dictionaries, typed keys
  components/       layout, buttons, fields, modal, rows, icons, QR
  screens/          onboarding, home, send, receive, request, pay, people,
                    subscriptions, guardian approval, recovery start/wait, ...
```

The `core/` layer does not import React. The UI talks to the wallet state, and
the wallet state talks to the chain and indexer through `core/`. That boundary
is what a future Kotlin/Compose app can mirror without copying JSX.

## Security model

This is a **non-custodial local wallet**, not a server account.

- The signing key is a secp256k1 key generated in the browser and stored as
  AES-GCM ciphertext in IndexedDB.
- The wrapping secret is a random device secret in IndexedDB. A platform passkey
  assertion (user verification required) gates access to the vault. The passkey
  is a local unlock, not an on-chain signature in v0.1.
- The recovery file is encrypted with PBKDF2-SHA256 (600k iterations) and
  AES-GCM. The password is never stored or sent.
- The app never sends the mnemonic to a server and has no custodial backend.
- XSS in the wallet origin can act inside an unlocked session. A production
  deployment needs a strict CSP, dependency review and a hardware-backed
  Android keystore later.
- A mandate lets a payee pull up to a per-period limit until it is revoked or
  expires. The limit, period and duration are enforced on-chain; the wallet
  shows every pull and offers an immediate revoke.
- Losing the device without a recovery file is survivable if guardians are set:
  the new device asks them to sign the new key, and the old device can cancel a
  pending recovery from the wallet banner.
- The UI still keeps a recovery banner until a file is created.
- The indexer is not trusted for balances or names: balances come from RPC and
  names resolve on-chain. History is a convenience and is marked degraded when
  the indexer is unavailable.

Real passkeys that sign transactions directly require the P-256 verifier from
Phase 6. This wallet is structured so the signing layer can be swapped without
rewriting the screens.

## Recovery with trusted people

1. On the new device: **Recover with trusted people**, enter the lost account's
   `@name` or address. The wallet creates a new key locally and shows a request
   link/QR.
2. Each guardian opens the link (or pastes the request code) in their own
   wallet, checks the old account and the new address, and signs. They send the
   approval link back.
3. The new device pastes the approvals. Every signature, the guardian list and
   the threshold are checked locally before the request is sent on-chain.
4. The account enters a timelock. The old device shows a warning with the
   execution time and can cancel while it still controls the key.
5. After the timelock the new device finishes the recovery. The address, name,
   balances and history stay; the key changes and the vault now signs as the
   account with the rotated key.

Request and approval payloads are Base64URL JSON in web links; the protocol
side is documented in ADR-012 in the chain repository. Camera scanning is not
implemented, so approvals are copied as links or codes.

The 24-word phrase is the key itself. It is shown once, right after the account
is created, behind two explicit warnings, and only after the user confirms the
words are written down. The app never shows it again and has no "show phrase"
screen. The default recovery path stays the encrypted file plus on-chain
guardians; an old phrase can go stale if the key was rotated.

## Design notes

- Cobalt and porcelain: a deep blue brand, pale blue page, white surfaces.
- Inter for everything; heavy tabular numerals for money.
- One bold element: the gradient balance card and the four round actions.
  The rest stays quiet: lists, thin borders, no shadow stack.
- Color carries meaning: cobalt for primary, green for incoming, red for errors.
  Asset marks are the only multicolor decoration.
- A small custom icon set; labels carry the meaning.
- No fiat totals. The wallet shows token amounts only. An issuer can publish a
  reference price later; the UI will label it as the issuer's price, not a
  market oracle.
- Gas is hidden. On the devnet the faucet funds the account; production should
  sponsor onboarding through `x/feegrant` or an operator budget.
- Desktop is a dark navigation rail plus a two-column dashboard, not a
  stretched phone screen.

## Checks

```bash
pnpm typecheck
pnpm build
```

Screens were verified against a local devnet with the indexer and faucet:
onboarding, `@anna` claim, send, instant request, pay from a second key,
history, recovery file, reset and import.

## Known limits

- A real `mbd:` scheme registration needs the native Android app; the PWA uses
  path links.
- No push notifications; live updates work while the app is open.
- No fiat on-ramp, no swap, no PSP, no fiat totals.
- Contacts are local; they are not synced between devices.
- The recovery file password is the user's responsibility; there is no email
  fallback.
- Android is a later native Kotlin/Compose app, not a WebView wrapper.
