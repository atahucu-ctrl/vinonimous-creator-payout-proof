import { test } from 'node:test';
import assert from 'node:assert';
import { isValidAddress, sep7PayUri, summarizePayments, proofScore, proofBundle, bundleDigest, toCsv, USDC_ISSUER } from '../lib.mjs';

const CREATOR = 'GBHSKDOEOCZKTTZN5QMF44MS3YWSG4BTOZ5UIB2AY32KWRYSGSB556RY';
const SPONSOR = 'GAJ6LTJBRIFYMHHDAROUNN33ZIBGVFY5U5AUDOWLZ4Y3R72PMUL2XAC4';
const op = (over) => ({ id: '1', type: 'payment', asset_type: 'native', amount: '50.0000000', from: SPONSOR, to: CREATOR, created_at: '2026-12-15T00:00:00Z', transaction_hash: 'a'.repeat(64), ...over });

test('address + sep7', () => {
  assert.equal(isValidAddress(CREATOR), true);
  assert.equal(isValidAddress('nope'), false);
  const u = sep7PayUri({ destination: CREATOR, amount: 5, asset: 'USDC' });
  assert.ok(u.startsWith('web+stellar:pay?') && u.includes(encodeURIComponent(USDC_ISSUER)));
});
test('summarize: fake-issuer USDC excluded, leaderboard + monthly', () => {
  const { totals, leaderboard, monthly, payments } = summarizePayments([
    op({}),
    op({ id: '2', type: 'path_payment_strict_receive', asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: USDC_ISSUER, amount: '10.0000000', transaction_hash: 'b'.repeat(64) }),
    op({ id: '3', asset_type: 'credit_alphanum4', asset_code: 'USDC', asset_issuer: 'GFAKE', amount: '999', transaction_hash: 'c'.repeat(64) }),
  ], CREATOR);
  assert.equal(totals.XLM.in, 50); assert.equal(totals.USDC.in, 10);
  assert.equal(payments.length, 2); assert.equal(leaderboard[0].count, 2);
  assert.equal(monthly[0].month, '2026-12');
});
test('score + bundle digest tamper-evidence + csv', () => {
  const { totals, leaderboard, monthly, payments } = summarizePayments([op({})], CREATOR);
  const { score, verdict } = proofScore({ totals, leaderboard, claimableCount: 1, hasUsdcTrustline: true });
  assert.ok(score > 40 && verdict.length > 3);
  const bundle = proofBundle({ address: CREATOR, totals, leaderboard, monthly, payments, score, verdict }, '2026-12-15T00:00:00.000Z');
  assert.equal(bundleDigest(bundle), bundle.digest);
  assert.notEqual(bundleDigest({ ...bundle, score: 100 }), bundle.digest);
  assert.match(toCsv(payments), /tx_hash/);
});

import { parseStroops, formatStroops, milestonePlan } from '../lib.mjs';
test('exact stroop math: no float drift', () => {
  assert.equal(formatStroops(parseStroops('0.1') + parseStroops('0.2')), '0.3000000');
  const many = Array.from({ length: 1000 }, (_, i) => op({ id: String(i), amount: '0.0000001', transaction_hash: 'd'.repeat(64) }));
  assert.equal(summarizePayments(many, CREATOR).totals.XLM.inExact, '0.0001000');
  assert.throws(() => parseStroops('1.00000001'));
});
test('milestone plan: tranches sum exactly, predicates time-locked', () => {
  const plan = milestonePlan({ creator: CREATOR, sponsor: SPONSOR, total: '100.0000001', asset: 'USDC',
    startAt: '2026-12-16T00:00:00Z',
    tranches: [{ label: 'signing', pct: 30, unlockDays: 0 }, { label: 'clip-live', pct: 40, unlockDays: 7 }, { label: 'views', pct: 30, unlockDays: 30 }] });
  const sum = plan.tranches.reduce((n, t) => n + parseStroops(t.amount), 0n);
  assert.equal(formatStroops(sum), '100.0000001');
  assert.equal(plan.tranches[0].creatorPredicate, 'unconditional');
  assert.match(plan.tranches[1].creatorPredicate, /not\(beforeAbsoluteTime/);
  assert.ok(plan.tranches[2].invoiceUri.startsWith('web+stellar:pay?'));
  assert.throws(() => milestonePlan({ creator: CREATOR, sponsor: SPONSOR, total: '10', tranches: [{ pct: 50, unlockDays: 0 }] }), /sum to 100/);
});

import { buildMilestoneTx } from '../lib.mjs';
import * as StellarSdk from '@stellar/stellar-sdk';
test('milestone XDR: signable tx, one claimable op per tranche, predicates intact', () => {
  const out = buildMilestoneTx({ creator: CREATOR, sponsor: SPONSOR, total: '100', asset: 'USDC', sequence: '12345',
    startAt: '2026-12-16T00:00:00Z',
    tranches: [{ label: 'signing', pct: 30, unlockDays: 0 }, { label: 'clip-live', pct: 70, unlockDays: 7 }] });
  const tx = StellarSdk.TransactionBuilder.fromXDR(out.unsignedXdr, StellarSdk.Networks.TESTNET);
  assert.equal(tx.operations.length, 2);
  assert.equal(tx.operations[0].type, 'createClaimableBalance');
  assert.equal(tx.operations[0].amount, '30.0000000');
  assert.equal(tx.operations[1].amount, '70.0000000');
  assert.equal(tx.operations[1].claimants.length, 2);
  assert.equal(tx.source, SPONSOR);
});

import { buildWalletTx } from '../lib.mjs';
test('wallet XDR: Freighter tip/escrow/claim decode correctly', () => {
  const tip = buildWalletTx({ kind: 'tip', source: SPONSOR, destination: CREATOR, asset: 'USDC', amount: '5', memo: 'great-clip', sequence: '999' });
  const t1 = StellarSdk.TransactionBuilder.fromXDR(tip.unsignedXdr, StellarSdk.Networks.TESTNET);
  assert.equal(t1.operations[0].type, 'payment');
  assert.equal(t1.operations[0].amount, '5.0000000');
  assert.equal(t1.operations[0].asset.issuer, USDC_ISSUER);
  assert.equal(t1.source, SPONSOR);
  const esc = buildWalletTx({ kind: 'escrow', source: SPONSOR, destination: CREATOR, amount: '25', sequence: '999' });
  const t2 = StellarSdk.TransactionBuilder.fromXDR(esc.unsignedXdr, StellarSdk.Networks.TESTNET);
  assert.equal(t2.operations[0].type, 'createClaimableBalance');
  assert.equal(t2.operations[0].claimants.length, 2);
  const claim = buildWalletTx({ kind: 'claim', source: CREATOR, balanceId: '0000000084882475a99dc1ffa63a144aa2239f67179c1f12316f1a3de9ae5852a6b1ddbe', sequence: '999' });
  const t3 = StellarSdk.TransactionBuilder.fromXDR(claim.unsignedXdr, StellarSdk.Networks.TESTNET);
  assert.equal(t3.operations[0].type, 'claimClaimableBalance');
  assert.throws(() => buildWalletTx({ kind: 'tip', source: 'nope', destination: CREATOR, amount: '1' }));
  assert.throws(() => buildWalletTx({ kind: 'bogus', source: SPONSOR, destination: CREATOR, amount: '1' }));
});
