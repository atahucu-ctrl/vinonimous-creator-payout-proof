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
