// Vinonimous Creator Payout Proof v2 — Stellar testnet, read-only core.
// No server-held keys: fans/brands sign with their own wallet (Freighter
// or SEP-7). The proof layer works for ANY Stellar address.
import { createHash } from 'node:crypto';
import * as StellarSdk from '@stellar/stellar-sdk';

export const HORIZON_URL = process.env.HORIZON_URL || 'https://horizon-testnet.stellar.org';
export const USDC_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'; // Circle, testnet
export const EXPLORER = 'https://stellar.expert/explorer/testnet';
export const horizon = new StellarSdk.Horizon.Server(HORIZON_URL);
export const isValidAddress = (a) => typeof a === 'string' && StellarSdk.StrKey.isValidEd25519PublicKey(a.trim());
const r7 = (n) => Math.round(n * 1e7) / 1e7;
export const isCircleUsdc = (op) => op.asset_type !== 'native' && op.asset_code === 'USDC' && op.asset_issuer === USDC_ISSUER;

export function sep7PayUri({ destination, amount, asset = 'XLM', memo = 'vinonimous-tip' }) {
  const p = new URLSearchParams({ destination, memo: memo.slice(0, 28), memo_type: 'MEMO_TEXT', msg: 'Tip via Vinonimous Payout Proof' });
  if (amount) p.set('amount', String(amount));
  if (asset === 'USDC') { p.set('asset_code', 'USDC'); p.set('asset_issuer', USDC_ISSUER); }
  return `web+stellar:pay?${p.toString()}`;
}

export function summarizePayments(records, address) {
  const totals = { XLM: { in: 0, out: 0, count: 0 }, USDC: { in: 0, out: 0, count: 0 } };
  const payments = [], payers = {}, monthly = {};
  for (const op of records) {
    if (!['payment', 'path_payment_strict_receive', 'path_payment_strict_send'].includes(op.type)) continue;
    const label = op.asset_type === 'native' ? 'XLM' : isCircleUsdc(op) ? 'USDC' : null;
    if (!label) continue; // look-alike issuer assets never count as proof
    const amount = parseFloat(op.amount || '0');
    const direction = op.to === address ? 'in' : op.from === address ? 'out' : 'other';
    if (direction !== 'other') { totals[label][direction] = r7(totals[label][direction] + amount); totals[label].count++; }
    if (direction === 'in') {
      payers[op.from] = payers[op.from] || { address: op.from, XLM: 0, USDC: 0, count: 0 };
      payers[op.from][label] = r7(payers[op.from][label] + amount); payers[op.from].count++;
      const m = (op.created_at || '').slice(0, 7);
      if (m) { monthly[m] = monthly[m] || { month: m, XLM: 0, USDC: 0 }; monthly[m][label] = r7(monthly[m][label] + amount); }
    }
    payments.push({ id: op.id, type: op.type, asset: label, amount: amount.toFixed(7), from: op.from, to: op.to, direction, createdAt: op.created_at, txHash: op.transaction_hash, explorer: `${EXPLORER}/tx/${op.transaction_hash}` });
  }
  const leaderboard = Object.values(payers).sort((a, b) => (b.USDC + b.XLM) - (a.USDC + a.XLM)).slice(0, 5);
  return { totals, payments, leaderboard, monthly: Object.values(monthly).sort((a, b) => a.month.localeCompare(b.month)) };
}

export function proofScore({ totals, leaderboard, claimableCount = 0, hasUsdcTrustline = false }) {
  const received = totals.XLM.in + totals.USDC.in;
  const parts = {
    payoutVolume: received >= 100 ? 30 : received >= 25 ? 22 : received > 0 ? 12 : 0,
    payerDiversity: Math.min(25, leaderboard.length * 5),
    stablecoin: totals.USDC.in > 0 ? 20 : hasUsdcTrustline ? 8 : 0,
    escrowProof: claimableCount > 0 ? 15 : 0,
    activity: Math.min(10, (totals.XLM.count + totals.USDC.count) * 2),
  };
  const score = Object.values(parts).reduce((a, b) => a + b, 0);
  return { score, parts, verdict: score >= 70 ? 'Strong payout proof' : score >= 40 ? 'Real payout history' : score > 0 ? 'Thin payout history' : 'No payouts yet' };
}

/** Canonical, hashable proof bundle a creator can attach to a rate card. */
export function proofBundle(report, issuedAt = new Date().toISOString()) {
  const core = {
    kind: 'vinonimous-payout-proof', version: 2, network: 'stellar-testnet',
    creator: report.address, issuedAt,
    totals: report.totals, score: report.score, verdict: report.verdict,
    topPayers: report.leaderboard, monthly: report.monthly,
    paymentTxHashes: report.payments.filter((p) => p.direction === 'in').map((p) => p.txHash),
    usdcIssuer: USDC_ISSUER,
  };
  const digest = createHash('sha256').update(JSON.stringify(core)).digest('hex');
  return { ...core, digest, verify: 'Recompute sha256(JSON of this object without digest/verify), then check each txHash on stellar.expert testnet.' };
}
export function bundleDigest(bundle) {
  const { digest, verify, ...core } = bundle;
  return createHash('sha256').update(JSON.stringify(core)).digest('hex');
}

export async function loadCreator(address) {
  const account = await horizon.loadAccount(address);
  const balances = account.balances.map((b) => ({
    asset: b.asset_type === 'native' ? 'XLM' : b.asset_code, issuer: b.asset_issuer || null,
    isCircleUsdc: b.asset_type !== 'native' && b.asset_code === 'USDC' && b.asset_issuer === USDC_ISSUER, balance: b.balance,
  }));
  const ops = await horizon.operations().forAccount(address).order('desc').limit(100).call();
  const { totals, payments, leaderboard, monthly } = summarizePayments(ops.records, address);
  let claimable = [];
  try {
    const cb = await horizon.claimableBalances().claimant(address).limit(20).call();
    claimable = cb.records.map((r) => ({ id: r.id, asset: r.asset === 'native' ? 'XLM' : r.asset.split(':')[0], amount: r.amount, sponsor: r.sponsor, explorer: `${EXPLORER}/claimable-balance/${r.id}` }));
  } catch { /* best effort */ }
  const hasUsdcTrustline = balances.some((b) => b.isCircleUsdc);
  const { score, parts, verdict } = proofScore({ totals, leaderboard, claimableCount: claimable.length, hasUsdcTrustline });
  return { address, balances, totals, payments: payments.slice(0, 30), leaderboard, monthly, claimable, hasUsdcTrustline, score, scoreParts: parts, verdict, explorer: `${EXPLORER}/account/${address}` };
}

export async function verifyTx(txHash, creator) {
  if (!/^[0-9a-fA-F]{64}$/.test(txHash || '')) throw new Error('tx hash must be 64 hex chars');
  const tx = await horizon.transactions().transaction(txHash).call();
  const ops = await horizon.operations().forTransaction(txHash).limit(50).call();
  const { payments } = summarizePayments(ops.records, creator || '');
  const toCreator = creator ? payments.filter((p) => p.to === creator && p.direction === 'in') : payments;
  return {
    hash: tx.hash, successful: tx.successful, ledger: tx.ledger, createdAt: tx.created_at,
    memo: tx.memo || null, source: tx.source_account, payments, paymentsToCreator: toCreator,
    verdict: tx.successful && toCreator.length ? 'PROVEN_PAYOUT' : tx.successful ? 'TX_OK_NO_PAYMENT_TO_CREATOR' : 'TX_FAILED',
    explorer: `${EXPLORER}/tx/${tx.hash}`,
  };
}

export function toCsv(payments) {
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const rows = [['time_utc', 'direction', 'asset', 'amount', 'from', 'to', 'tx_hash', 'explorer']];
  for (const p of payments) rows.push([p.createdAt, p.direction, p.asset, p.amount, p.from, p.to, p.txHash, p.explorer]);
  return rows.map((r) => r.map(esc).join(',')).join('\n') + '\n';
}
