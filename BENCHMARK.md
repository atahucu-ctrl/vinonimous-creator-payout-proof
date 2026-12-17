# BENCHMARK — Stellar Hacks: Full Orbit (bedah 16 Des 2026)

Deadline **29 Des 2026 20:00 UTC** · pool $10.000 top-10 (1st $3.000, 2nd
$2.000, 3rd $1.250, 4th $1.000, 5th $750, 6–10th $400) · judging: working
30 · innovation 25 · market fit 25 · code quality 20. Hanya kerja selama
hackathon yang dinilai; yang tak bisa dikonfirmasi juri = dianggap tidak ada.
Syarat: repo publik + README jelas + jalan di Stellar (testnet/mainnet) +
contract ID/tx hash. Submit SEKALI menjelang deadline (edit pasca-submit
tidak terbukti bebas).

## Ranking belum publik — dasar identifikasi top 1–3

Galeri BUIDL DoraHacks tidak publik (catatan internal: 129 BUIDL / 806
hackers, builds private). Jadi top 1–3 di bawah = **terkuat yang
teridentifikasi dari repo publik** per 16 Des, bukan ranking resmi. Urutan
berdasarkan bukti publik terkuat (deployed + verifiable + tema mixtape 2026:
Soroban, x402/agent payments, ZK, smart account/passkey, CCTP).

### #1 Stellar Policy Pay — https://github.com/Stellar-Policy-Pay/contracts
Soroban vault untuk AI agent: owner fund vault, executor hanya bisa gerak
USDC sesuai policy (daily/weekly/lifetime budget, allowlist, `__check_auth`
validasi satu transfer x402 persis), passkey-owned vault, CCTP bridge
withdraw, backend + frontend terpisah, hosted app, transfer Circle USDC
testnet terverifikasi (ledger 5977074). **Kenapa top:** menyentuh hampir
semua tema mixtape sekaligus (Soroban + x402 + passkey + CCTP), arsitektur
multi-repo serius, bukti on-chain. **Celahnya:** baseline sudah ada sebelum
hackathon (tx verifikasi 28 Nov, sebelum submission dibuka 14 Des) — aturan
"only work done during the hackathon is scored" memotong nilai baseline-nya;
setup berat (Node 22.20+, MongoDB 8, Rust 1.91+, Stellar CLI 30) = juri
clone-run berisiko gagal; pasar agent-vault masih spekulatif, belum ada user
nyata yang ditunjukkan.

### #2 Arisan Orbit — https://github.com/Pras454/arisan-orbit
Arisan (rotating savings) trustless: kontrak Soroban custody iuran, pot
rilis per aturan; compiled soroban-sdk 30, **deployed testnet**
`CAWW367POWQKUUPE247FA56VKCODTPXBU5TQK56IXUAITCFJNFDRPCC4`, siklus penuh
terbukti on-chain (init 2 member → contribute ×2 → payout 20 XLM → round=1),
web demo lokal, no-deps. **Kenapa top:** market fit SEA sangat konkret
(arisan = perilaku nyata Indonesia), kontrak deployed + full-cycle proof,
jujur soal status. **Celahnya:** kontrak kecil (5 fungsi, wasm ~9 KB),
demo web masih simulasi lokal (bukan wallet-signed flow), belum ada
stablecoin/USDC, belum ada user/traction, fitur tipis di luar siklus inti.

### #3 Archetype terkuat tersembunyi (tidak teridentifikasi namanya)
Dengan 129 BUIDL private, hampir pasti ada build Soroban/x402/ZK lain
sekelas #1–#2 yang belum publik. Benchmark jujur harus mengasumsikan #3 =
"kontrak Soroban deployed + tema mixtape + demo hosted". Melawan archetype
ini, keunggulan harus datang dari market fit + working product yang mulus
di-clone juri, bukan dari klaim teknologi.

## Posisi kita (Vinonimous Creator Payout Proof) vs top 1–3

Kuat: workflow kreator nyata (pipeline clip 3×/hari yang benar-benar jalan),
proof page alamat apa pun, USDC Circle asli via DEX path payment (bukan
token demo), claimable-balance escrow, proof bundle ber-hash, SEP-7, embed
card, EN/ID, satu dependency, `npm install && npm start && npm test`.
Lemah vs #1/#2: **tidak ada kontrak Soroban deployed** (innovation kalah di
mata juri mixtape), repo **belum publik** (syarat wajib — fatal kalau submit
begini), demo bergantung quick-tunnel + proxy demo service (rapuh), belum ada
Freighter signing UX, milestone escrow baru berupa plan+XDR belum dieksekusi
on-chain sebagai tranche.

## Yang dikerjakan 16 Des (v3 + v3.1, terbukti lokal)

1. **Milestone escrow tranches** (`/api/milestone-plan`): split payout
   kampanye jadi tranche time-locked (30% signing / 40% clip-live +7d / 30%
   views +30d), predicate creator `not(beforeAbsoluteTime(unlock))`, sponsor
   reclaim setelah unlock+grace 7 hari, invoice SEP-7 per tranche. Jujur:
   predicate klasik menegakkan *waktu*, bukan bukti delivery — itu Soroban.
2. **Unsigned XDR builder** (`/api/milestone-plan?xdr=1`): plan jadi satu tx
   signable berisi `createClaimableBalance` per tranche; sponsor sign di
   wallet sendiri, server tanpa kunci. Test decode XDR: 2 op, amount +
   claimants persis.
3. **Exact stroop math** (BigInt) menggantikan float di totals; test
   1000×0.0000001 = 0.0001000 persis, amount >7 desimal ditolak.
4. **Pagination 500 ops + coverage honesty**: v2 diam-diam memotong di 100
   ops (totals salah di akun sibuk); v3 melaporkan `opsScanned/truncated`
   di API, UI, dan proof bundle v3 (+ open escrows di bundle).
5. Test **6/6 lolos**, smoke lokal health 3.0 + milestone-plan + error path
   pct≠100. Commit lokal `c5e19b5` + commit v3.1 menyusul file ini.

## Nilai akhir: layak mengalahkan top 1–3?

**BELUM layak mengklaim mengalahkan #1.** Policy Pay unggul innovation +
kedalaman teknis secara telak; kita hanya menang market-fit-kejelasan +
kemudahan clone-run. **Melawan #2 Arisan: seimbang, bisa menang** di working
product (fitur jauh lebih lengkap, USDC asli, bundle/embed/SEP-7) tapi kalah
"kontrak deployed" dan market story arisan sama kuatnya dengan kreator.
**Melawan archetype #3: belum aman** selama repo belum publik + demo tunnel.
Target realistis hari ini: **top-10 ($400) layak, top-3 belum.** Bukti:
6/6 test, tx testnet terverifikasi (tip XLM/USDC path payment, escrow
create/claim), XDR milestone ter-decode di test. Sisa gap penentu:
(1) repo publik, (2) tranche milestone benar-benar dieksekusi on-chain,
(3) demo stabil tanpa tunnel/proxy rapuh, (4) Soroban atau setidaknya
Freighter signing agar innovation tidak nol di tema mixtape.

## Iterasi berikutnya (jangan berhenti) + tanggal

- **17–18 Des:** eksekusi tranche milestone asli di testnet (sign XDR dari
  sponsor demo, catat tx + claimable ID per tranche, screenshot); Freighter
  connect + sign tip/escrow dari browser juri.
- **19–21 Des:** repo publik (gh login parent/user), README render check,
  video v3 (milestone + coverage), deploy demo stabil (domain/tunnel
  watchdog terverifikasi dari luar).
- **22–26 Des:** opsi Soroban milestone escrow minimal (release by sponsor
  attest / time) bila toolchain VPS memungkinkan; kalau tidak, perdalam
  classic: multi-sponsor campaign page + rate-card PDF dari bundle.
- **27 Des:** freeze fitur, recheck semua tx/demo/test dari clone bersih.
- **28 Des:** final package + submit rehearsal (isi BUIDL, jangan submit).
- **29 Des sebelum 20:00 UTC:** submit SEKALI, screenshot konfirmasi.

## Status link 16 Des 2026 malam (VPS Altare suspend)
Demo trycloudflare mati; rehost GitHub Pages static snapshot LIVE
terverifikasi 200 ~19:15 WIB. Detail + field edit: `UPDATE-PACK.md`.

## Update lever 17 Des 2026 (dikerjakan, bukti live)

- **Tranche milestone DIEKSEKUSI on-chain testnet**: tx
  `e5940e4db65e3d6fd934e97089e8ea1371eb76cc9a0486dad04578a36391fed2`
  ledger 6292363 sukses, 100 XLM 30/40/30 (signing unconditional,
  clip-live unlock 24 Des 2026, views unlock 16 Jan 2027), claimable ID
  per tranche di `milestone-proof.json`, screenshot
  `milestone-proof-20261217.png`. Sponsor demo BARU
  `GBN4FHY6JPHP33O2SQR5KV5WXO6T5AC67EL5GVTCTSYQ7OFAUPZGPGDS`
  (friendbot, kunci lama hanya di VPS suspend; secret baru ter-backup
  mode 600 di luar repo hari itu juga, tidak di-commit).
- **Freighter connect/sign tip+escrow+milestone**: UI + endpoint
  `POST /api/wallet/build` (unsigned XDR, sequence segar Horizon) +
  fallback build XDR in-browser pakai SDK vendored
  (`public/vendor/` stellar-sdk 17.5.0 + freighter-api 6.0.1) sehingga
  signing jalan juga di snapshot statis GitHub Pages. Build XDR browser
  terbukti headless (XDR_OK, freighterApi functions ada); sign beneran
  butuh extension Freighter juri — belum teruji end-to-end dengan
  extension asli. Test **7/7 lolos**.
- Gap tersisa vs top 1-3: belum ada Soroban (Policy Pay/Arisan tetap
  unggul innovation), demo utama masih snapshot statis (live server
  menunggu VPS pulih — retry terjadwal 18 Des 09:00 WIB), video v3
  belum. Target top-10 makin kokoh; top-3 masih butuh Soroban/video.
