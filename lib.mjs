// Vinonimous Creator Payout Proof v3 — Stellar testnet, read-only core.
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
// Exact money math: Stellar amounts are int64 stroops (7 decimals). Floats
// silently drift on busy accounts, so totals accumulate as BigInt stroops.
export function parseStroops(amount) {
  const m = /^(-?)(\d+)(?:\.(\d{1,7}))?$/.exec(String(amount).trim());
  if (!m) throw new Error(`invalid Stellar amount: ${amount}`);
  const v = BigInt(m[2]) * 10000000n + BigInt((m[3] || '').padEnd(7, '0'));
  return m[1] ? -v : v;
}
export const stroopsToNumber = (v) => Number(v) / 1e7;
export function formatStroops(v) {
  const neg = v < 0n, a = neg ? -v : v;
  return `${neg ? '-' : ''}${a / 10000000n}.${String(a % 10000000n).padStart(7, '0')}`;
}
export const isCircleUsdc = (op) => op.asset_type !== 'native' && op.asset_code === 'USDC' && op.asset_issuer === USDC_ISSUER;

export function sep7PayUri({ destination, amount, asset = 'XLM', memo = 'vinonimous-tip' }) {
  const p = new URLSearchParams({ destination, memo: memo.slice(0, 28), memo_type: 'MEMO_TEXT', msg: 'Tip via Vinonimous Payout Proof' });
  if (amount) p.set('amount', String(amount));
  if (asset === 'USDC') { p.set('asset_code', 'USDC'); p.set('asset_issuer', USDC_ISSUER); }
  return `web+stellar:pay?${p.toString()}`;
}

export function summarizePayments(records, address) {
  const acc = { XLM: { in: 0n, out: 0n, count: 0 }, USDC: { in: 0n, out: 0n, count: 0 } };
  const payments = [], payers = {}, monthly = {};
  for (const op of records) {
    if (!['payment', 'path_payment_strict_receive', 'path_payment_strict_send'].includes(op.type)) continue;
    const label = op.asset_type === 'native' ? 'XLM' : isCircleUsdc(op) ? 'USDC' : null;
    if (!label) continue; // look-alike issuer assets never count as proof
    let stroops; try { stroops = parseStroops(op.amount || '0'); } catch { continue; }
    const amount = stroopsToNumber(stroops);
    const direction = op.to === address ? 'in' : op.from === address ? 'out' : 'other';
    if (direction !== 'other') { acc[label][direction] += stroops; acc[label].count++; }
    if (direction === 'in') {
      payers[op.from] = payers[op.from] || { address: op.from, XLM: 0, USDC: 0, count: 0 };
      payers[op.from][label] = r7(payers[op.from][label] + amount); payers[op.from].count++;
      const m = (op.created_at || '').slice(0, 7);
      if (m) { monthly[m] = monthly[m] || { month: m, XLM: 0, USDC: 0 }; monthly[m][label] = r7(monthly[m][label] + amount); }
    }
    payments.push({ id: op.id, type: op.type, asset: label, amount: amount.toFixed(7), from: op.from, to: op.to, direction, createdAt: op.created_at, txHash: op.transaction_hash, explorer: `${EXPLORER}/tx/${op.transaction_hash}` });
  }
  const leaderboard = Object.values(payers).sort((a, b) => (b.USDC + b.XLM) - (a.USDC + a.XLM)).slice(0, 5);
  const totals = Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, {
    in: stroopsToNumber(v.in), out: stroopsToNumber(v.out), count: v.count,
    inExact: formatStroops(v.in), outExact: formatStroops(v.out),
  }]));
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
    kind: 'vinonimous-payout-proof', version: 3, network: 'stellar-testnet',
    creator: report.address, issuedAt,
    totals: report.totals, score: report.score, verdict: report.verdict,
    topPayers: report.leaderboard, monthly: report.monthly,
    paymentTxHashes: report.payments.filter((p) => p.direction === 'in').map((p) => p.txHash),
    usdcIssuer: USDC_ISSUER,
    coverage: report.coverage || null, // ops scanned + truncation honesty
    openEscrows: (report.claimable || []).map((c) => ({ id: c.id, asset: c.asset, amount: c.amount, sponsor: c.sponsor })),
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
  // Paginate (v2 silently truncated at 100 ops -> wrong totals on busy
  // accounts). Cap 500 for latency; coverage says exactly what was scanned.
  const MAX_OPS = Number(process.env.MAX_OPS || 500);
  let page = await horizon.operations().forAccount(address).order('desc').limit(100).call();
  const records = [...page.records];
  while (page.records.length === 100 && records.length < MAX_OPS) {
    page = await page.next();
    records.push(...page.records);
  }
  const coverage = {
    opsScanned: records.length, maxOps: MAX_OPS,
    truncated: page.records.length === 100 && records.length >= MAX_OPS,
    newestAt: records[0]?.created_at || null,
    oldestAt: records[records.length - 1]?.created_at || null,
    note: 'Totals cover the scanned window only; truncated=true means older history exists beyond it.',
  };
  const { totals, payments, leaderboard, monthly } = summarizePayments(records, address);
  let claimable = [];
  try {
    const cb = await horizon.claimableBalances().claimant(address).limit(20).call();
    claimable = cb.records.map((r) => ({ id: r.id, asset: r.asset === 'native' ? 'XLM' : r.asset.split(':')[0], amount: r.amount, sponsor: r.sponsor, explorer: `${EXPLORER}/claimable-balance/${r.id}` }));
  } catch { /* best effort */ }
  const hasUsdcTrustline = balances.some((b) => b.isCircleUsdc);
  const { score, parts, verdict } = proofScore({ totals, leaderboard, claimableCount: claimable.length, hasUsdcTrustline });
  return { address, balances, totals, coverage, payments: payments.slice(0, 30), leaderboard, monthly, claimable, hasUsdcTrustline, score, scoreParts: parts, verdict, explorer: `${EXPLORER}/account/${address}` };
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

/**
 * Milestone escrow plan (v3 lever): split a campaign payout into time-locked
 * claimable-balance tranches. Each tranche: creator can claim only at/after
 * its unlock time (predicateNot(predicateBeforeAbsoluteTime(unlock)));
 * sponsor can reclaim only after unlock + grace if still unclaimed.
 * Honest scope: classic predicates enforce TIME, not delivery/view proof —
 * that needs Soroban (roadmap). Amounts split in exact stroops; the last
 * tranche absorbs rounding so tranches always sum to the total.
 */
export function milestonePlan({ creator, sponsor, total, asset = 'XLM', tranches, startAt = new Date().toISOString(), graceDays = 7 }) {
  if (!isValidAddress(creator || '') || !isValidAddress(sponsor || '')) throw new Error('creator and sponsor must be valid G... addresses');
  if (!['XLM', 'USDC'].includes(asset)) throw new Error('asset must be XLM or USDC');
  if (!Array.isArray(tranches) || !tranches.length || tranches.length > 12) throw new Error('tranches: 1-12 items');
  const pctSum = tranches.reduce((n, t) => n + Number(t.pct), 0);
  if (Math.abs(pctSum - 100) > 1e-9) throw new Error(`tranche pct must sum to 100 (got ${pctSum})`);
  const totalStroops = parseStroops(total);
  if (totalStroops <= 0n) throw new Error('total must be > 0');
  const start = Math.floor(Date.parse(startAt) / 1000);
  if (!Number.isFinite(start)) throw new Error('startAt must be an ISO date');
  let allocated = 0n;
  const out = tranches.map((t, i) => {
    const unlockDays = Number(t.unlockDays ?? 0);
    if (!(unlockDays >= 0 && unlockDays <= 365)) throw new Error('unlockDays must be 0-365');
    const stroops = i === tranches.length - 1
      ? totalStroops - allocated
      : (totalStroops * BigInt(Math.round(Number(t.pct) * 100))) / 10000n;
    allocated += stroops;
    const unlockAt = start + Math.round(unlockDays * 86400);
    const reclaimAt = unlockAt + Math.round(graceDays * 86400);
    return {
      label: String(t.label || `milestone-${i + 1}`).slice(0, 40), pct: Number(t.pct),
      amount: formatStroops(stroops), asset, unlockAt: new Date(unlockAt * 1000).toISOString(),
      creatorPredicate: unlockDays === 0 ? 'unconditional' : `not(beforeAbsoluteTime(${unlockAt}))`,
      sponsorReclaimPredicate: `not(beforeAbsoluteTime(${reclaimAt}))`,
      invoiceUri: sep7PayUri({ destination: creator, amount: formatStroops(stroops), asset, memo: `vinonimous-${String(t.label || i + 1).slice(0, 14)}` }),
    };
  });
  return {
    kind: 'vinonimous-milestone-escrow-plan', version: 3, network: 'stellar-testnet',
    creator, sponsor, asset, total: formatStroops(totalStroops), graceDays,
    tranches: out,
    enforcement: 'time-locked claimable balances (classic Stellar predicates); delivery/view-count proof requires Soroban — roadmap, not claimed',
    nextStep: 'Sponsor creates one claimable balance per tranche with the predicates above; creator claims each after its unlock.',
  };
}

/**
 * v3.1 leap: turn the milestone plan into a real, signable transaction.
 * Builds ONE unsigned XDR with a createClaimableBalance op per tranche and
 * the exact predicates from milestonePlan. The sponsor reviews + signs in
 * their own wallet (Freighter / Stellar Lab) — server never holds keys.
 * `sequence` must be the sponsor account's current sequence (fetch from
 * Horizon before signing; a stale sequence simply fails on-chain, safely).
 */
export function buildMilestoneTx({ creator, sponsor, total, asset = 'XLM', tranches, startAt, graceDays = 7, sequence = '0', fee = '1000' }) {
  const plan = milestonePlan({ creator, sponsor, total, asset, tranches, startAt, graceDays });
  const start = Math.floor(Date.parse(startAt || new Date().toISOString()) / 1000);
  const assetObj = asset === 'XLM' ? StellarSdk.Asset.native() : new StellarSdk.Asset('USDC', USDC_ISSUER);
  const account = new StellarSdk.Account(sponsor, String(sequence));
  const builder = new StellarSdk.TransactionBuilder(account, {
    fee: String(fee), networkPassphrase: StellarSdk.Networks.TESTNET,
  });
  plan.tranches.forEach((t, i) => {
    const unlockDays = Number(tranches[i].unlockDays ?? 0);
    const unlockAt = start + Math.round(unlockDays * 86400);
    const reclaimAt = unlockAt + Math.round(graceDays * 86400);
    const creatorPredicate = unlockDays === 0
      ? StellarSdk.Claimant.predicateUnconditional()
      : StellarSdk.Claimant.predicateNot(StellarSdk.Claimant.predicateBeforeAbsoluteTime(String(unlockAt)));
    const sponsorPredicate = StellarSdk.Claimant.predicateNot(
      StellarSdk.Claimant.predicateBeforeAbsoluteTime(String(reclaimAt)));
    builder.addOperation(StellarSdk.Operation.createClaimableBalance({
      asset: assetObj, amount: t.amount,
      claimants: [new StellarSdk.Claimant(creator, creatorPredicate), new StellarSdk.Claimant(sponsor, sponsorPredicate)],
    }));
  });
  const tx = builder.setTimeout(86400).build();
  return {
    ...plan, unsignedXdr: tx.toXDR(), networkPassphrase: StellarSdk.Networks.TESTNET,
    signHow: 'Sponsor: paste unsignedXdr into Stellar Lab / Freighter (testnet), verify amounts + predicates, sign + submit. Fetch a fresh sequence first if this XDR was built with a placeholder.',
    sequenceUsed: String(sequence),
  };
}

/**
 * v3.2 Freighter lever: build an unsigned XDR the visitor signs in their
 * own Freighter wallet (tip payment, escrow lock, or escrow claim).
 * Server never holds keys; sequence must be the source account's current
 * sequence (server fetches it from Horizon when the caller omits it).
 */
export function buildWalletTx({ kind, source, destination, asset = 'XLM', amount, memo, balanceId, sequence = '0', fee = '1000' }) {
  if (!isValidAddress(source || '')) throw new Error('source must be a valid G... address');
  if (!['tip', 'escrow', 'claim'].includes(kind)) throw new Error('kind must be tip|escrow|claim');
  if (!['XLM', 'USDC'].includes(asset)) throw new Error('asset must be XLM or USDC');
  const assetObj = asset === 'XLM' ? StellarSdk.Asset.native() : new StellarSdk.Asset('USDC', USDC_ISSUER);
  const account = new StellarSdk.Account(source, String(sequence));
  const builder = new StellarSdk.TransactionBuilder(account, {
    fee: String(fee), networkPassphrase: StellarSdk.Networks.TESTNET,
  });
  if (kind === 'claim') {
    if (!/^[0-9a-fA-F]{72}$/.test(balanceId || '')) throw new Error('balanceId must be 72 hex chars');
    builder.addOperation(StellarSdk.Operation.claimClaimableBalance({ balanceId }));
  } else {
    if (!isValidAddress(destination || '')) throw new Error('destination must be a valid G... address');
    const stroops = parseStroops(amount);
    if (stroops <= 0n) throw new Error('amount must be > 0');
    const amt = formatStroops(stroops);
    if (kind === 'tip') {
      builder.addOperation(StellarSdk.Operation.payment({ destination, asset: assetObj, amount: amt }));
      if (memo) builder.addMemo(StellarSdk.Memo.text(String(memo).slice(0, 28)));
    } else {
      // Escrow: creator claims anytime; sponsor reclaims after 7 days.
      const reclaimAt = Math.floor(Date.now() / 1000) + 7 * 86400;
      builder.addOperation(StellarSdk.Operation.createClaimableBalance({
        asset: assetObj, amount: amt,
        claimants: [
          new StellarSdk.Claimant(destination, StellarSdk.Claimant.predicateUnconditional()),
          new StellarSdk.Claimant(source, StellarSdk.Claimant.predicateNot(
            StellarSdk.Claimant.predicateBeforeAbsoluteTime(String(reclaimAt)))),
        ],
      }));
    }
  }
  const tx = builder.setTimeout(86400).build();
  return {
    kind, source, destination: destination || null, asset, amount: amount ? formatStroops(parseStroops(amount)) : null,
    unsignedXdr: tx.toXDR(), networkPassphrase: StellarSdk.Networks.TESTNET,
    signHow: 'Sign unsignedXdr in Freighter (testnet), then submit the signed XDR to Horizon testnet.',
    sequenceUsed: String(sequence),
  };
}
