# Vinonimous — Creator Payout Proof on Stellar

**Shareable, verifiable creator payouts.** A clip creator shares one link;
anyone can audit what they were actually paid in XLM and Circle USDC on
Stellar, who paid them, tip them live, and see campaign money locked in
escrow before the clip even ships. The creator can download a hashable
**proof bundle** and attach it to the next sponsor rate-card negotiation.

Built for **Stellar Hacks: Full Orbit** (deadline 29 Dec 2026, 20:00 UTC).
Runs on **Stellar testnet** — demo funds are friendbot-funded and hold no
real value. **No server-held keys**: the proof layer is read-only for
any address; fans/brands pay from their own wallet via SEP-7.

![Proof page](screenshot-v2.png)

## Live demo

- Demo: https://atahucu-ctrl.github.io/vinonimous-creator-payout-proof/ (static snapshot demo on GitHub Pages; run locally for live data)
  (Cloudflare quick tunnel from the demo VPS — URL can change on restart;
  check `/root/stellar-payout-proof-v2/tunnel.log` on the host)
- Demo creator: `GBHSKDOEOCZKTTZN5QMF44MS3YWSG4BTOZ5UIB2AY32KWRYSGSB556RY`
  ([stellar.expert](https://stellar.expert/explorer/testnet/account/GBHSKDOEOCZKTTZN5QMF44MS3YWSG4BTOZ5UIB2AY32KWRYSGSB556RY))
- Demo sponsor (milestone, 17 Dec): `GBN4FHY6JPHP33O2SQR5KV5WXO6T5AC67EL5GVTCTSYQ7OFAUPZGPGDS` (fresh friendbot testnet account; the original sponsor `GAJ6LTJB…2XAC4` key was only on the suspended demo VPS)
- Share link: `/?creator=G...` works for **any** Stellar address.
- Embed card: `/card.svg?address=G...` · snippet via `/api/embed?address=G...`

## Why

Creator campaign payouts run on DMs and screenshots: brands promise,
creators can't prove they were (or weren't) paid, and the next brand has
no evidence to price a deal. Vinonimous runs a real clip pipeline
(YouTube/TikTok, 3 posts/day) plus a Solana payout tracker; this is the
Stellar-native proof layer for the same workflow, built during the
hackathon window.

## What it does

1. **Proof page + score** — paste any `G...` address: live XLM +
   Circle-USDC balances, verified in/out totals, payout feed with
   explorer links, top-payer leaderboard, payouts-by-month chart, and an
   explainable 0–100 proof score (volume, payer diversity, stablecoin
   share, escrow, activity). Look-alike "USDC" from non-Circle issuers is
   **excluded** from every total.
2. **Proof bundle** — `GET /api/proof?address=G...` returns canonical
   JSON (totals, score, top payers, monthly, payment tx hashes) with a
   SHA-256 digest; `POST /api/proof/verify` recomputes the digest and
   re-checks totals against live Horizon state. Tampering is obvious.
3. **Tip jar** — one-click demo tip (XLM classic payment; USDC delivered
   exactly via `pathPaymentStrictReceive` over the Stellar DEX — sponsor
   pays XLM, creator receives Circle USDC, no fake demo token), plus a
   SEP-7 `web+stellar:pay` link for fans' own wallets.
4. **Campaign escrow** — a brand locks payout first as a **claimable
   balance**: creator claims anytime, sponsor can only reclaim after
   7 days unclaimed (`predicateNot(predicateBeforeAbsoluteTime)`).
   No custodian account, no trust-me.
5. **Tx verifier** — paste a tx hash, get `PROVEN_PAYOUT` only if the tx
   succeeded *and* paid this creator in XLM/Circle USDC.
6. **Milestone escrow plan (v3)** — `GET /api/milestone-plan` splits a
   campaign payout into time-locked claimable-balance tranches (e.g. 30%
   signing / 40% clip-live +7d / 30% views +30d): creator claims each only
   after its unlock, sponsor reclaims after unlock + 7-day grace. Exact
   stroop math, per-tranche SEP-7 invoice. Honest scope: classic predicates
   enforce *time*, not delivery proof — that is the Soroban roadmap.
7. **Freighter wallet signing (v3.2)** — connect Freighter (testnet) and sign tip / escrow / milestone tranches yourself: the server builds the unsigned XDR (`POST /api/wallet/build`, fresh sequence from Horizon), and on the static GitHub Pages snapshot the same XDR is built in-browser with the vendored official SDK (`public/vendor/`, stellar-sdk 17.5.0 + freighter-api 6.0.1). No server-held keys either way.
8. **Exports** — CSV payout history and an embeddable SVG proof card for
   bios / link-in-bio / rate-card pages. EN/ID UI toggle for SEA creators.

## Verified testnet transactions

| Flow | Tx |
|---|---|
| Creator USDC trustline | [`982c117a…ea6809`](https://stellar.expert/explorer/testnet/tx/982c117a20cbf53f17a62f026fa1c762cbbbae89acd24f1e2b6c6065c6ea6809) |
| XLM tip 50 (sponsor → creator) | [`9ce97866…a57c1`](https://stellar.expert/explorer/testnet/tx/9ce97866c8ba1e6454ca144fea47fdf65cf65f524fa66c29c6f7f7fda1ea57c1) |
| USDC tip 10 via path payment | [`178d4ef9…f491e42`](https://stellar.expert/explorer/testnet/tx/178d4ef97a41a34c59e35576a1f29eb2bdb817f8324e36c6739cae432f491e42) |
| Escrow create 75 XLM (claimable) | [`f1bf62c2…5970247`](https://stellar.expert/explorer/testnet/tx/f1bf62c2856f665d6c98bc13ec77d9f63662ebac4ab1a8145be1943195970247) |
| Escrow claim by creator | [`3918aade…cb701`](https://stellar.expert/explorer/testnet/tx/3918aade79e8de97ed253d84c69dd55e4dbf56f522939b80647362a00afcb701) |
| Open escrow 25 XLM (claim it in the demo) | [`93cddbd0…02555`](https://stellar.expert/explorer/testnet/tx/93cddbd065649541a5ac16f10af6ec7d86c4a4401148d88bcc6ad49d3cd02555) |
| v2 live tip 1 XLM (15 Dec) | [`96a6426a…e63a`](https://stellar.expert/explorer/testnet/tx/96a6426aeefc9cb7b6d4c3c4ae85c590141a535176db8b9bd4288fdb4eaae63a) |
| **Milestone escrow executed (17 Dec): 100 XLM in 3 time-locked tranches 30/40/30** | [`e5940e4d…fed2`](https://stellar.expert/explorer/testnet/tx/e5940e4db65e3d6fd934e97089e8ea1371eb76cc9a0486dad04578a36391fed2) (ledger 6292363; claimable IDs in `milestone-proof.json`) |

USDC issuer (Circle, testnet): `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`

## Run it yourself (one command after install)

Node ≥ 18, one dependency (`@stellar/stellar-sdk`):

```bash
npm install
npm start            # http://127.0.0.1:8913
npm test             # 7 unit tests: summarizer, score, bundle, SEP-7, CSV, exact stroops, milestone plan
```

No secrets required: the proof layer is read-only. Optional env vars
(see `.env.example`): `PORT`, `HORIZON_URL`, `DEMO_CREATOR`,
`DEMO_SPONSOR`, `DEMO_API_URL` (one-click demo tip/escrow proxy; point it
at a sponsor-signing demo service or leave unset for read-only + SEP-7).

## API

| Endpoint | Description |
|---|---|
| `GET /api/health` · `GET /api/config` | network, demo accounts, issuer |
| `GET /api/creator?address=G...` | balances, totals, feed, leaderboard, monthly, escrows, score |
| `GET /api/proof?address=G...` | hashable proof bundle (SHA-256 digest) |
| `POST /api/proof/verify` | recompute digest + compare totals to live Horizon |
| `GET /api/verify?tx=<hash>&creator=G...` | payout verdict for a tx |
| `GET /api/sep7?address=&amount=&asset=XLM\|USDC&memo=` | SEP-7 payment URI |
| `GET /api/export.csv?address=G...` | CSV payout history |
| `GET /card.svg?address=G...` · `GET /api/embed?address=G...` | embeddable proof card |
| `GET/POST /api/milestone-plan` | time-locked tranche escrow plan + SEP-7 invoices |
| `POST /api/wallet/build` `{kind:tip\|escrow\|claim, source, destination, asset, amount}` | unsigned XDR for Freighter signing |
| `POST /api/demo/tip` `{asset, amount, memo}` | live demo tip via sponsor service |
| `POST /api/demo/escrow` `{amount}` · `POST /api/demo/claim` `{balanceId}` | claimable-balance escrow |

## Design choices / honest scope

- **Classic Stellar over Soroban**: claimable balances + path payments
  already give non-custodial escrow and exact-USDC delivery with audited
  protocol primitives. v3 adds time-locked milestone tranches on the same
  primitives; release-on-delivery/view-proof needs Soroban and stays
  roadmap, not claimed as done.
- **Coverage honesty (v3)**: history paginates to 500 ops (v2 silently
  truncated at 100); every report/bundle states ops scanned + truncation.
  Totals accumulate in exact BigInt stroops, never floats.
- **No fake USDC.** Demo USDC is real Circle testnet USDC bought on the
  DEX via path payment, so the issuer check is meaningful.
- **Friendbot funding is not a payout** — only payment/path-payment ops
  count toward verified totals.
- Proof score is *evidence strength*, not a safety rating.
- Mainnet path: same read-only layer + wallet signing (Freighter/SEP-7);
  no server-held keys by design.

## License

MIT
