// Execute the milestone escrow plan for real on Stellar TESTNET.
// Sponsor demo key: read from SPONSOR_ENV_FILE (default
// ../stellar-hacks/.env.sponsor-demo, mode 600, gitignored). If absent, a
// fresh testnet sponsor is generated, friendbot-funded, and the secret is
// written there mode 600 the same day (never printed, never committed).
// Idempotent: if milestone-proof.json already has a tx hash, exits.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as StellarSdk from '@stellar/stellar-sdk';
import { buildMilestoneTx, horizon, EXPLORER } from '../lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const proofPath = path.join(here, '..', 'milestone-proof.json');
const envFile = process.env.SPONSOR_ENV_FILE
  || path.join(here, '..', '..', 'stellar-hacks', '.env.sponsor-demo');
const CREATOR = process.env.DEMO_CREATOR || 'GBHSKDOEOCZKTTZN5QMF44MS3YWSG4BTOZ5UIB2AY32KWRYSGSB556RY';

if (fs.existsSync(proofPath)) {
  const prev = JSON.parse(fs.readFileSync(proofPath, 'utf8'));
  if (prev.txHash) { console.log('already executed:', prev.txHash); process.exit(0); }
}

let sponsor;
if (fs.existsSync(envFile)) {
  const m = /SPONSOR_SECRET=(\S+)/.exec(fs.readFileSync(envFile, 'utf8'));
  if (!m) throw new Error(`no SPONSOR_SECRET in ${envFile}`);
  sponsor = StellarSdk.Keypair.fromSecret(m[1]);
  console.log('sponsor demo (existing backup):', sponsor.publicKey());
} else {
  sponsor = StellarSdk.Keypair.random();
  fs.writeFileSync(envFile,
    `# Stellar TESTNET demo sponsor, created ${new Date().toISOString()}\n`
    + `# Old sponsor key was only on the suspended Altare VPS.\n`
    + `SPONSOR_SECRET=${sponsor.secret()}\nSPONSOR_PUBLIC=${sponsor.publicKey()}\n`,
    { mode: 0o600 });
  fs.chmodSync(envFile, 0o600);
  console.log('sponsor demo (new, secret backed up mode 600):', sponsor.publicKey());
  const r = await fetch(`https://friendbot.stellar.org?addr=${sponsor.publicKey()}`);
  if (!r.ok) throw new Error(`friendbot ${r.status}: ${(await r.text()).slice(0, 200)}`);
  console.log('friendbot funded');
}

const account = await horizon.loadAccount(sponsor.publicKey());
console.log('sponsor balance:', account.balances.find((b) => b.asset_type === 'native')?.balance, 'XLM seq', account.sequence);

const tranches = [
  { label: 'signing', pct: 30, unlockDays: 0 },
  { label: 'clip-live', pct: 40, unlockDays: 7 },
  { label: 'views-30d', pct: 30, unlockDays: 30 },
];
const built = buildMilestoneTx({
  creator: CREATOR, sponsor: sponsor.publicKey(), total: '100', asset: 'XLM',
  tranches, graceDays: 7, sequence: account.sequence,
});
const tx = StellarSdk.TransactionBuilder.fromXDR(built.unsignedXdr, StellarSdk.Networks.TESTNET);
tx.sign(sponsor);
const res = await horizon.submitTransaction(tx);
console.log('milestone tx:', res.hash, 'ledger', res.ledger, 'successful', res.successful);

// Claimable balance IDs per tranche. Match on amount AND creator predicate
// unlock epoch (two tranches can share an amount, e.g. 30/40/30).
let mine = [];
for (let attempt = 0; attempt < 5 && mine.length < tranches.length; attempt++) {
  try {
    const cb = await horizon.claimableBalances().claimant(CREATOR).limit(50).call();
    mine = cb.records.filter((r) => r.sponsor === sponsor.publicKey()
      && r.last_modified_ledger === res.ledger);
  } catch { await new Promise((r) => setTimeout(r, 3000)); }
}
const creatorUnlock = (r) => {
  const c = r.claimants.find((x) => x.destination === CREATOR);
  return c?.predicate?.unconditional ? 'unconditional'
    : String(c?.predicate?.not?.abs_before_epoch || '');
};
const matchTranche = (t) => mine.find((r) => r.amount === Number(t.amount).toFixed(7)
  && (t.creatorPredicate === 'unconditional'
    ? creatorUnlock(r) === 'unconditional'
    : t.creatorPredicate.includes(creatorUnlock(r))));
const proof = {
  kind: 'vinonimous-milestone-escrow-proof', network: 'stellar-testnet',
  executedAt: new Date().toISOString(),
  sponsor: sponsor.publicKey(), creator: CREATOR,
  note: 'Sponsor is a fresh friendbot-funded testnet demo account (old sponsor key only on suspended VPS). Secret backed up mode 600 outside the repo, never committed.',
  total: built.total, asset: built.asset, graceDays: built.graceDays,
  txHash: res.hash, ledger: res.ledger, successful: res.successful,
  explorer: `${EXPLORER}/tx/${res.hash}`,
  tranches: built.tranches.map((t) => ({
    label: t.label, pct: t.pct, amount: t.amount, asset: t.asset, unlockAt: t.unlockAt,
    creatorPredicate: t.creatorPredicate, sponsorReclaimPredicate: t.sponsorReclaimPredicate,
    claimableBalanceId: matchTranche(t)?.id || null,
    claimableExplorer: matchTranche(t)
      ? `${EXPLORER}/claimable-balance/${matchTranche(t).id}` : null,
  })),
};
fs.writeFileSync(proofPath, JSON.stringify(proof, null, 2) + '\n');
console.log(JSON.stringify(proof, null, 2));
