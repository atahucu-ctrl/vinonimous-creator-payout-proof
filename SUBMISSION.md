# Stellar Hacks: Full Orbit — submission package (v3)

Deadline: **29 Dec 2026, 20:00 UTC** · $10,000 pool, top 10, paid in XLM.
Judging: working product 30 · innovation 25 · market fit 25 · code quality 20.
DoraHacks: account atahucu registered, **no BUIDL yet (no duplicate)**,
129 BUIDLs / 806 hackers, builds private.
**CRITICAL: no evidence of free edit after Submit for Review — submit ONCE
near deadline with the final repo version. Do not submit early.**

## Project name
Vinonimous — Creator Payout Proof on Stellar

## One-liner
Shareable proof page where anyone can verify a clip creator's XLM + Circle
USDC payouts on Stellar — proof score, payer leaderboard, live tip jar
(exact USDC via DEX path payment), claimable-balance campaign escrow, and a
hashable proof bundle for sponsor rate cards, and time-locked milestone escrow tranches.

## Links to submit (recheck tunnel right before submitting)
- Live demo v2: https://atahucu-ctrl.github.io/vinonimous-creator-payout-proof/
  (quick tunnel; check `/root/stellar-payout-proof-v2/tunnel.log` on VPS)
- Repo: PENDING public push — local git committed (9f20970), gh not logged
  in on this VM. Suggested name: `vinonimous-creator-payout-proof`.
  Parent/user: one GitHub login, then push; verify repo public + README
  renders + screenshot visible before submitting.
- Demo creator: GBHSKDOEOCZKTTZN5QMF44MS3YWSG4BTOZ5UIB2AY32KWRYSGSB556RY
- Demo sponsor: GAJ6LTJBRIFYMHHDAROUNN33ZIBGVFY5U5AUDOWLZ4Y3R72PMUL2XAC4
- Video: `demo-video.mp4` in this folder (upload to YouTube, paste link).

## Verified testnet txs
- USDC path-payment tip: 178d4ef97a41a34c59e35576a1f29eb2bdb817f8324e36c6739cae432f491e42
- XLM tip: 9ce97866c8ba1e6454ca144fea47fdf65cf65f524fa66c29c6f7f7fda1ea57c1
- Escrow create: f1bf62c2856f665d6c98bc13ec77d9f63662ebac4ab1a8145be1943195970247
- Escrow claim: 3918aade79e8de97ed253d84c69dd55e4dbf56f522939b80647362a00afcb701
- Open escrow for judges: 93cddbd065649541a5ac16f10af6ec7d86c4a4401148d88bcc6ad49d3cd02555
- v2 live tip 15 Dec: 96a6426aeefc9cb7b6d4c3c4ae85c590141a535176db8b9bd4288fdb4eaae63a
- **Milestone escrow EXECUTED 17 Dec: e5940e4db65e3d6fd934e97089e8ea1371eb76cc9a0486dad04578a36391fed2** (100 XLM, tranches 30 signing unconditional / 40 clip-live unlock 24 Dec / 30 views unlock 16 Jan 2027; sponsor GBN4FHY6JPHP33O2SQR5KV5WXO6T5AC67EL5GVTCTSYQ7OFAUPZGPGDS; claimable IDs in milestone-proof.json)
- Freighter connect/sign tip+escrow+milestone live in UI (vendored SDK, works on static Pages snapshot too); test 7/7

## Judge walkthrough (60 seconds)
1. Open demo → proof page: score 70, totals, top payer, monthly chart.
2. Download proof bundle → digest; verify endpoint returns BUNDLE_INTACT.
3. Tip jar: send 2 USDC → real path-payment tx, feed + totals update.
4. Escrow: claim the open 25 XLM, or lock a new escrow then claim it.
5. Verify box prefilled with seed USDC tx → PROVEN_PAYOUT.
6. Milestone plan: /api/milestone-plan splits 100 USDC 30/40/30 with unlock predicates.
7. Paste any other G... address; copy embed card for a bio page.

## Video script (<=2:30, voiceover + burned subtitles)
[0:00] "Brands pay clip creators in DMs and screenshots. Nobody can prove
who got paid. Vinonimous fixes that on Stellar."
[0:15] "One shareable link: XLM and Circle USDC received, who paid, a
proof score with a breakdown. Look-alike USDC from fake issuers never
counts."
[0:40] "Download the proof bundle — canonical JSON with a SHA-256 digest.
Verify it against live Horizon state. Tampering is obvious. That bundle
is the creator's rate-card evidence."
[1:05] "Fans tip live. USDC arrives as exact Circle USDC through a DEX
path payment — no fake demo token. Or pay from your own wallet with SEP-7."
[1:30] "Campaigns: the brand locks escrow first as a claimable balance.
Creator claims anytime; sponsor reclaims only after seven days. No
custodian, no trust-me."
[1:55] "Paste any transaction hash — PROVEN_PAYOUT only if it really paid
this creator. Embed the proof card in a bio. English and Bahasa Indonesia
for Southeast Asian creators."
[2:15] "Vinonimous Creator Payout Proof. Built on Stellar testnet, no
server-held keys, open source. Verify, don't trust screenshots."

## Pre-submit checklist (parent, near deadline)
- [ ] Push repo public, verify README/screenshot/tx links render.
- [ ] Recheck tunnel URL + demo tip/escrow/claim live; top up sponsor if drained.
- [ ] Upload video, paste link; fill BUIDL fields from this file.
- [ ] Submit ONCE, screenshot confirmation. KYC/W-8 only at payout.
