// Vinonimous Creator Payout Proof v3 — no server-held keys.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { USDC_ISSUER, isValidAddress, sep7PayUri, loadCreator, verifyTx, proofBundle, bundleDigest, toCsv, milestonePlan, buildMilestoneTx, buildWalletTx, horizon } from './lib.mjs';

const PORT = process.env.PORT || 8913;
const DEMO_CREATOR = process.env.DEMO_CREATOR || 'GBHSKDOEOCZKTTZN5QMF44MS3YWSG4BTOZ5UIB2AY32KWRYSGSB556RY';
const DEMO_SPONSOR = process.env.DEMO_SPONSOR || 'GAJ6LTJBRIFYMHHDAROUNN33ZIBGVFY5U5AUDOWLZ4Y3R72PMUL2XAC4';
// One-click judge demo is proxied to the v1 demo service (testnet sponsor).
const DEMO_API = process.env.DEMO_API_URL || 'http://127.0.0.1:8901';
const SEED_TX = '178d4ef97a41a34c59e35576a1f29eb2bdb817f8324e36c6739cae432f491e42';
const here = path.dirname(fileURLToPath(import.meta.url));
const cache = new Map();
async function cachedCreator(address) {
  const hit = cache.get(address);
  if (hit && Date.now() - hit.at < 20000) return hit.data;
  const data = await loadCreator(address);
  cache.set(address, { at: Date.now(), data });
  return data;
}
const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};
const readBody = (req) => new Promise((resolve) => {
  let d = ''; req.on('data', (c) => { d += c; if (d.length > 65536) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch { resolve({}); } });
});
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return send(res, 200, fs.readFileSync(path.join(here, 'public', 'index.html'), 'utf8'), 'text/html; charset=utf-8');
    }
    if (url.pathname.startsWith('/vendor/')) {
      const file = path.join(here, 'public', 'vendor', path.basename(url.pathname));
      if (!fs.existsSync(file)) return send(res, 404, { error: 'not found' });
      return send(res, 200, fs.readFileSync(file, 'utf8'), 'application/javascript; charset=utf-8');
    }
    if (url.pathname === '/api/health') return send(res, 200, { ok: true, version: '3.0', network: 'stellar-testnet', creator: DEMO_CREATOR, serverHeldKeys: false });
    if (url.pathname === '/api/config') return send(res, 200, { network: 'testnet', horizon: 'https://horizon-testnet.stellar.org', usdcIssuer: USDC_ISSUER, creator: DEMO_CREATOR, sponsor: DEMO_SPONSOR, seedTx: SEED_TX });
    const address = (url.searchParams.get('address') || DEMO_CREATOR).trim();
    if (['/api/creator', '/api/proof', '/api/export.csv', '/card.svg', '/api/embed'].includes(url.pathname)) {
      if (!isValidAddress(address)) return send(res, 400, { error: 'invalid Stellar address (G...)' });
      const report = await cachedCreator(address);
      if (url.pathname === '/api/creator') return send(res, 200, report);
      if (url.pathname === '/api/proof') return send(res, 200, proofBundle(report));
      if (url.pathname === '/api/export.csv') {
        res.writeHead(200, { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="stellar-payouts-${address.slice(0, 8)}.csv"` });
        return res.end(toCsv(report.payments));
      }
      if (url.pathname === '/api/embed') {
        const origin = `https://${req.headers.host}`;
        return send(res, 200, { snippet: `<a href="${origin}/?creator=${address}"><img src="${origin}/card.svg?address=${address}" alt="Verified Stellar payouts — score ${report.score}/100" width="480"></a>`, score: report.score, verdict: report.verdict });
      }
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="360"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#7c5cff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><rect width="960" height="360" rx="28" fill="#0e1628"/><text x="48" y="82" font-family="sans-serif" font-size="34" font-weight="800" fill="#eef2ff">VINONIMOUS · Payout Proof</text><text x="48" y="150" font-family="sans-serif" font-size="54" font-weight="900" fill="url(#g)">${report.score}/100 — ${esc(report.verdict)}</text><text x="48" y="215" font-family="sans-serif" font-size="30" fill="#c7d2fe">${report.totals.USDC.in} USDC + ${report.totals.XLM.in} XLM received · ${report.leaderboard.length} payer(s)</text><text x="48" y="285" font-family="monospace" font-size="24" fill="#93a4c7">${address.slice(0, 10)}…${address.slice(-10)} · Stellar testnet · verify on stellar.expert</text></svg>`;
      return send(res, 200, svg, 'image/svg+xml');
    }
    if (url.pathname === '/api/verify') {
      const creator = (url.searchParams.get('creator') || DEMO_CREATOR).trim();
      return send(res, 200, await verifyTx((url.searchParams.get('tx') || '').trim(), isValidAddress(creator) ? creator : null));
    }
    if (url.pathname === '/api/sep7') {
      if (!isValidAddress(address)) return send(res, 400, { error: 'invalid Stellar address' });
      return send(res, 200, { uri: sep7PayUri({ destination: address, amount: url.searchParams.get('amount'), asset: url.searchParams.get('asset') || 'XLM', memo: url.searchParams.get('memo') || 'vinonimous-tip' }) });
    }
    if (url.pathname === '/api/milestone-plan') {
      const q = req.method === 'POST' ? await readBody(req) : Object.fromEntries(url.searchParams);
      const tranches = typeof q.tranches === 'string' ? JSON.parse(q.tranches) : q.tranches;
      const args = { creator: q.creator || DEMO_CREATOR, sponsor: q.sponsor || DEMO_SPONSOR, total: q.total || '100', asset: q.asset || 'XLM', tranches: tranches || [{ label: 'signing', pct: 30, unlockDays: 0 }, { label: 'clip-live', pct: 40, unlockDays: 7 }, { label: 'views-30d', pct: 30, unlockDays: 30 }] };
      if (url.searchParams.get('xdr') === '1' || q.xdr) return send(res, 200, buildMilestoneTx({ ...args, sequence: q.sequence || '0' }));
      return send(res, 200, milestonePlan(args));
    }
    if (req.method === 'POST' && url.pathname === '/api/wallet/build') {
      // Freighter flow: server builds unsigned XDR (fresh sequence from
      // Horizon), visitor signs in their own wallet, submits to Horizon.
      const q = await readBody(req);
      if (!isValidAddress(q.source || '')) return send(res, 400, { error: 'source must be a valid G... address' });
      const acct = await horizon.loadAccount(q.source);
      return send(res, 200, buildWalletTx({
        kind: q.kind, source: q.source, destination: q.destination || DEMO_CREATOR,
        asset: q.asset || 'XLM', amount: q.amount, memo: q.memo, balanceId: q.balanceId,
        sequence: acct.sequence,
      }));
    }
    if (req.method === 'POST' && url.pathname === '/api/proof/verify') {
      const bundle = await readBody(req);
      const digestOk = bundle.digest === bundleDigest(bundle);
      let live = null;
      if (isValidAddress(bundle.creator || '')) {
        const report = await cachedCreator(bundle.creator);
        live = { totalsMatch: JSON.stringify(report.totals) === JSON.stringify(bundle.totals), liveTotals: report.totals, liveScore: report.score };
      }
      return send(res, 200, { digestOk, ...live, verdict: digestOk ? 'BUNDLE_INTACT' : 'BUNDLE_TAMPERED' });
    }
    if (req.method === 'POST' && ['/api/demo/tip', '/api/demo/escrow', '/api/demo/claim'].includes(url.pathname)) {
      const body = await readBody(req);
      const r = await fetch(DEMO_API + url.pathname, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
      return send(res, r.status, await r.json().catch(() => ({ error: 'demo service unavailable' })));
    }
    return send(res, 404, { error: 'not found' });
  } catch (e) {
    const detail = e?.response?.data?.detail || e.message;
    return send(res, 500, { error: String(detail).slice(0, 300) });
  }
});
server.listen(PORT, '127.0.0.1', () => console.log(`payout-proof v3 on 127.0.0.1:${PORT} creator=${DEMO_CREATOR}`));
