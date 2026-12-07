# Phase 5 decisions

Recorded after the design questionnaire. These are product decisions for the
wallet, not consensus changes.

| Decision | Choice | Why |
|---|---|---|
| Signing in v0.1 | local secp256k1 key + platform biometric unlock | Ship the wallet without a consensus change; P-256 passkeys are Phase 6 |
| Recovery | encrypted recovery file + on-chain guardians; 24-word phrase shown once at creation | A file and a password are understandable; guardians survive a lost device; the phrase is a last-resort backup captured once |
| Names | on-chain `x/names` | Trustless resolution without an indexer; stable address makes the name follow key rotation |
| Name policy | first come, one per account, Latin, no transfer/auction | Small and safe for a testnet; fees prevent free squatting in production |
| Value display | token amounts only | No price oracle and no fake dollar total |
| Home | balance, assets, recent history, three tabs | A wallet should answer “how much” and “what happened” first |
| Request settlement | instant for normal wallet invoices, hold for escrow and merchant flows | A consumer invoice should credit the payee immediately; custody is a separate product choice |
| MVP scope | onboarding, send/receive, names/contacts, request, QR/links | The shortest path to the 60-second payment promise |
| New recipient | invite link | No auto-creation on receive (ADR-002) and no claim module yet |
| Gas | faucet + hidden fee | Devnet onboarding cannot ask a newcomer to buy gas; production uses a sponsor |
| Android | PWA now, native Kotlin/Compose later | Do not put the wallet behind a native rewrite |
| Design | cobalt and porcelain, light + dark | Clean fintech: one blue gradient balance card, white surfaces, Inter, desktop dashboard |
| Language | RU + EN | The project is Russian-first and open source |
| Name | Mabed Wallet | Clear connection to the network |
| Repository | separate from the chain | The wallet is a consumer product; the chain stays protocol-only |

## Deferred

- Real P-256 passkey signatures (Phase 6).
- Guardian recovery approval links: a guardian signs a request in their own
  wallet and the recovering device collects the signatures.
- Subscriptions and mandates in the consumer wallet.
- Reference shop and mini-game.
- Push notifications.
- Multiple accounts/profiles.
- Token/NFT creation in the wallet (developer dashboard owns that).
- Fiat totals or issuer reference prices.
