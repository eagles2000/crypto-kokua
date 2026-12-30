// Live data for Tide Check, Sleeping Whales and Top 5 by Niche. Used by /api/live?feed=...
// Every source is free and is credited on the page that uses it.
const CONFIG = require('./niches.js');
const UA = 'Mozilla/5.0 (compatible; CryptoKokua/1.0; +https://www.cryptokokua.com)';

async function grab(url, as = 'json', timeout = 12000) {
  const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(timeout) });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' from ' + new URL(url).hostname);
  return r[as]();
}
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// Straight-line scoring between fixed points, for example [[0.8,0],[1,10]]
function scale(x, pts) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + (d - b) * (x - a) / (c - a); }
  return pts[pts.length - 1][1];
}

/* ---------- TIDE CHECK ---------- */
const HALVINGS = ['2012-11-28', '2016-07-09', '2020-05-11', '2024-04-20'].map((d) => Date.parse(d + 'T00:00:00Z'));
const SCORE = {
  record: [[-0.8, 0], [0, 100]],
  long: [[0.8, 0], [1, 10], [2.5, 60], [4, 90], [5, 100]],
  short: [[0.5, 0], [1, 45], [1.5, 80], [2.4, 100]],
  mood: [[0, 0], [100, 100]],
  calendar: [[0, 45], [17.5, 100], [30, 0], [48, 45]]
};
const bandOf = (s) => s < 25 ? 'Low tide' : s < 45 ? 'Lower water' : s < 60 ? 'Middle water' : s < 75 ? 'Higher water' : 'High tide';

function readingsFrom(weeks, fng) {
  // weeks: [{t, high, low, close}] oldest first. fng: Map of day number -> value.
  const out = [];
  let record = 0;
  for (let i = 0; i < weeks.length; i++) {
    const w = weeks[i];
    record = Math.max(record, Math.min(w.high, 1.35 * Math.max(w.open, w.close))); // ignores one-off bad prints
    if (i < 199) continue;
    const wk200 = avg(weeks.slice(i - 199, i + 1).map((x) => x.close));
    const d200 = avg(weeks.slice(i - 28, i + 1).map((x) => x.close));
    const end = Math.min(w.t + 6 * 86400000, w.now || Infinity);
    const halving = HALVINGS.filter((h) => h <= end).pop();
    const months = (end - halving) / 86400000 / 30.44;
    const day = Math.floor(end / 86400000), moods = [];
    for (let k = 0; k < 30; k++) { const v = fng.get(day - k); if (v != null) moods.push(v); }
    const raw = { record: w.close / record - 1, long: w.close / wk200, short: w.close / d200, mood: moods.length >= 7 ? avg(moods) : null, calendar: months };
    const s = {};
    for (const k in raw) s[k] = raw[k] == null ? null : Math.round(scale(raw[k], SCORE[k]));
    const have = Object.values(s).filter((x) => x != null);
    out.push({ t: end, price: w.close, low: w.low, high: w.high, record, wk200, d200, raw, s, score: Math.round(avg(have)), n: have.length });
  }
  return out;
}

async function gauge(now = Date.now()) {
  const [k, f] = await Promise.all([
    grab('https://api.kraken.com/0/public/OHLC?pair=XBTUSD&interval=10080'),
    grab('https://api.alternative.me/fng/?limit=0').catch(() => null)
  ]);
  const rows = k && k.result && Object.values(k.result).find(Array.isArray);
  if (!rows || rows.length < 260) throw new Error('No price history');
  const weeks = rows.map((r) => ({ t: r[0] * 1000, open: +r[1], high: +r[2], low: +r[3], close: +r[4] }));
  weeks[weeks.length - 1].now = now;
  const fng = new Map(((f && f.data) || []).map((x) => [Math.floor(x.timestamp / 86400), +x.value]));
  const all = readingsFrom(weeks, fng), cur = all[all.length - 1];
  const near = (iso) => { const t = Date.parse(iso + 'T00:00:00Z'); return all.reduce((a, b) => Math.abs(b.t - 3 * 86400000 - t) < Math.abs(a.t - 3 * 86400000 - t) ? b : a); };
  const turns = [['2017-12-17', 'top'], ['2018-12-15', 'bottom'], ['2021-04-14', 'top'], ['2021-11-10', 'top'], ['2022-11-21', 'bottom'], ['2025-10-06', 'top']]
    .map(([d, kind]) => { const r = near(d); return { date: d, kind, price: kind === 'top' ? r.high : r.low, score: r.score, band: bandOf(r.score) }; });
  // How early did "Low tide" show up in past bear markets, and how much further did the price fall?
  const early = [['2018-01-01', '2019-02-01'], ['2022-01-01', '2023-01-15']].map(([a, b]) => {
    const w = all.filter((r) => r.t >= Date.parse(a) && r.t <= Date.parse(b)), first = w.find((r) => r.score < 25);
    if (!first) return null;
    const low = Math.min(...w.filter((r) => r.t >= first.t).map((r) => r.low));
    const lowAt = w.find((r) => r.t >= first.t && r.low === low);
    return { year: +a.slice(0, 4), first: first.t, price: first.price, low, further: low / first.price - 1, weeks: Math.round((lowAt.t - first.t) / 604800000) };
  }).filter(Boolean);
  return {
    updated: new Date(now).toISOString(), score: cur.score, band: bandOf(cur.score), price: cur.price, record: cur.record,
    dials: { record: { v: cur.raw.record, s: cur.s.record }, long: { v: cur.raw.long, ref: cur.wk200, s: cur.s.long }, short: { v: cur.raw.short, ref: cur.d200, s: cur.s.short }, mood: { v: cur.raw.mood, s: cur.s.mood }, calendar: { v: cur.raw.calendar, s: cur.s.calendar } },
    history: all.map((r) => [r.t, Math.round(r.price), r.score]), turns, early, moodInHistory: fng.size > 400
  };
}

/* ---------- SLEEPING WHALES ---------- */
function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/), split = (l) => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
  const head = split(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((l) => { const v = split(l), o = {}; head.forEach((h, i) => { o[h] = v[i] || ''; }); return o; });
}
const BIG = 5000; // A single move this large with no name attached is almost always a company's storage, not a person.
function shapeWhales(rows, now) {
  const since = now - 30 * 86400000, seen = new Set(), list = [];
  for (const r of rows) {
    const t = Date.parse(r.confirmed_at), btc = Math.max(+r.dormant_btc || 0, +r.early_era_btc || 0), days = +r.max_dormancy_days || 0;
    if (!t || t < since || !/^[0-9a-f]{64}$/.test(r.txid) || seen.has(r.txid) || btc < 1 || days < 5 * 365) continue;
    seen.add(r.txid);
    const from = r.from_entity.trim(), to = r.to_entity.trim();
    const total = +r.total_value_btc || 0;
    const kind = from || (btc >= BIG && !to) ? 'house' : to ? 'exchange' : 'unknown';
    list.push({ tx: r.txid, t, btc: Math.round(btc * 100) / 100, yrs: Math.round(days / 365.25 * 10) / 10, days, usd: total > 0 && +r.usd_then ? Math.round(+r.usd_then * Math.min(1, btc / total)) : null, from, to, kind, early: /early_era/.test(r.reasons) });
  }
  // Moves on the same day, of the same age and kind, are nearly always one owner. Show them as one wake-up.
  list.sort((a, b) => b.t - a.t);
  const groups = [];
  for (const m of list) {
    const g = groups.find((x) => x.kind === m.kind && x.to === m.to && x.from === m.from && Math.abs(x.t - m.t) < 86400000 && Math.abs(x.days - m.days) <= 3);
    if (g) { g.txs.push(m.tx); g.btc = Math.round((g.btc + m.btc) * 100) / 100; g.usd = g.usd != null && m.usd != null ? g.usd + m.usd : null; g.yrs = Math.max(g.yrs, m.yrs); g.early = g.early || m.early; }
    else { const { tx, ...rest } = m; groups.push({ ...rest, txs: [tx] }); }
  }
  // A batch that adds up to a very large amount is treated the same as one very large move.
  for (const g of groups) if (g.kind === 'unknown' && !g.early && g.btc >= BIG) g.kind = 'house';
  return groups;
}
async function whales(now = Date.now()) {
  const month = (d) => new Date(d).toISOString().slice(0, 7);
  const months = [...new Set([month(now), month(now - 30 * 86400000)])];
  const got = await Promise.all(months.map((m) => grab(`https://btc.network/notable-transactions/${m}.csv`, 'text', 20000).then(parseCSV).catch(() => null)));
  if (!got.some(Boolean)) throw new Error('No transaction data');
  return { updated: new Date(now).toISOString(), moves: shapeWhales(got.filter(Boolean).flat(), now).slice(0, 400) };
}

/* ---------- TOP 5 BY NICHE ---------- */
async function niches(draft = false, now = Date.now()) {
  const show = (n) => n.published || draft;
  const ids = [...new Set(CONFIG.niches.filter(show).flatMap((n) => n.coins.slice(0, 5).map((c) => c.id)))];
  const [cats, coins] = await Promise.all([
    grab('https://api.coingecko.com/api/v3/coins/categories').catch(() => []),
    grab('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&per_page=100&price_change_percentage=30d,1y&ids=' + ['bitcoin', ...ids].map(encodeURIComponent).join(',')).catch(() => [])
  ]);
  const by = new Map((Array.isArray(coins) ? coins : []).map((c) => [c.id, c])), btc = by.get('bitcoin');
  const y = (c) => c && typeof c.price_change_percentage_1y_in_currency === 'number' ? c.price_change_percentage_1y_in_currency : null;
  const list = CONFIG.niches.map((n) => {
    const cat = (Array.isArray(cats) ? cats : []).find((c) => c.id === n.cat) || (Array.isArray(cats) ? cats : []).find((c) => n.match.test(c.name || ''));
    return {
      id: n.id, name: n.name, what: n.what, year: n.year, watch: n.watch, src: n.src, published: n.published,
      group: cat ? { mcap: +cat.market_cap || null, d1: cat.market_cap_change_24h, url: 'https://www.coingecko.com/en/categories/' + encodeURIComponent(cat.id) } : null,
      coins: show(n) ? n.coins.slice(0, 5).map((c) => {
        const m = by.get(c.id), max = m && (m.max_supply || m.total_supply), out = m && max ? m.circulating_supply / max : null;
        return { id: c.id, why: c.why, real: c.real, paid: c.paid, name: m ? m.name : c.id, sym: m ? String(m.symbol).toUpperCase() : '', price: m ? m.current_price : null, mcap: m ? m.market_cap : null, rank: m ? m.market_cap_rank : null,
          d30: m ? m.price_change_percentage_30d_in_currency : null, y1: y(m), out, big: m && m.market_cap ? m.market_cap >= 5e8 : null, beat: c.id === 'bitcoin' ? 'self' : y(m) != null && y(btc) != null ? y(m) > y(btc) : null };
      }) : []
    };
  });
  return { updated: new Date(now).toISOString(), reviewed: CONFIG.reviewed, draft, btc: btc ? { y1: y(btc), d30: btc.price_change_percentage_30d_in_currency } : null, niches: list };
}

module.exports = { gauge, whales, niches, shapeWhales, parseCSV, readingsFrom, scale, bandOf };
