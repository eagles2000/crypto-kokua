// Crypto Pulse: crypto narratives, buzz, perps, bets and paid hype in one place.
// Sources (each linked on the page): CoinGecko (narrative categories, trending searches, prices;
// free plan, credit shown), Hyperliquid public market data (perps), DEX Screener (paid boosts),
// Polymarket (crypto bets), and crypto news sites' RSS feeds (headlines link to the publisher).
// No Reddit data. Every source is optional: if one is down, that section says so and the rest still works.

const UA = 'Mozilla/5.0 (compatible; CryptoKokua/1.0; +https://www.cryptokokua.com)';
const H = 3600000;

async function getJSON(url, opts = {}) {
  const r = await fetch(url, { method: opts.method || 'GET', body: opts.body, headers: { 'User-Agent': UA, Accept: 'application/json', ...(opts.headers || {}) }, signal: AbortSignal.timeout(opts.timeout || 10000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function getText(url, timeout = 9000) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(timeout) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}
const num = (x) => { const n = parseFloat(x); return isFinite(n) ? n : 0; };
const numOrNull = (x) => { const n = parseFloat(x); return isFinite(n) ? n : null; };

// ---------- narratives (CoinGecko categories) ----------
// Skip catch-all and exchange-portfolio categories so the list shows real stories (AI, RWA, memes...).
const SKIP_CAT = /portfolio|ecosystem|^smart contract platform$|^layer 1|^layer 2|^stablecoins?$|usd stablecoin|^exchange-based|^centralized exchange|^proof of (work|stake)|^made in|^fan token|^tokenized gold$|^wrapped|^bridged|^liquid staking tokens?$|^governance$|^decentralized finance|^alleged sec securities/i;
function shapeCategories(list) {
  return (Array.isArray(list) ? list : [])
    .filter((c) => c && c.name && num(c.market_cap) > 1e8 && !SKIP_CAT.test(c.name))
    .map((c) => ({ id: c.id, name: String(c.name), mcap: num(c.market_cap), chg: numOrNull(c.market_cap_change_24h), vol: num(c.volume_24h), top: (c.top_3_coins || []).slice(0, 3), url: 'https://www.coingecko.com/en/categories/' + encodeURIComponent(c.id || '') }));
}
async function getCategories() { return shapeCategories(await getJSON('https://api.coingecko.com/api/v3/coins/categories')); }
function narrativeLists(cats, n = 12) {
  const withChg = cats.filter((c) => c.chg != null);
  return {
    hottest: withChg.slice().sort((a, b) => b.chg - a.chg).slice(0, n),
    coldest: withChg.slice().sort((a, b) => a.chg - b.chg).slice(0, 5),
    busiest: cats.slice().sort((a, b) => b.vol - a.vol).slice(0, n),
    up: withChg.filter((c) => c.chg > 0).length,
    down: withChg.filter((c) => c.chg < 0).length
  };
}

// ---------- prices and trending (CoinGecko) ----------
const STABLES = new Set(['USDT', 'USDC', 'DAI', 'FDUSD', 'TUSD', 'USDE', 'USDS', 'PYUSD', 'USD1', 'BUSD', 'USDD', 'RLUSD', 'USDG', 'USDF', 'FRAX', 'GHO', 'USDB', 'USD0', 'SUSDE', 'BSC-USD', 'USDTB', 'XAUT', 'PAXG', 'WBTC', 'WETH', 'STETH', 'WSTETH', 'WEETH', 'CBBTC', 'LBTC', 'JITOSOL', 'BNSOL', 'RSETH', 'EZETH', 'WBETH', 'METH', 'SOLVBTC']);
async function getMarkets() {
  const j = await getJSON('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=120&page=1&price_change_percentage=24h,7d');
  return (Array.isArray(j) ? j : []).filter((c) => !STABLES.has(String(c.symbol).toUpperCase())).map((c) => ({ id: c.id, sym: String(c.symbol).toUpperCase(), name: c.name, price: numOrNull(c.current_price), d1: numOrNull(c.price_change_percentage_24h_in_currency != null ? c.price_change_percentage_24h_in_currency : c.price_change_percentage_24h), d7: numOrNull(c.price_change_percentage_7d_in_currency), mcap: num(c.market_cap), vol: num(c.total_volume), rank: c.market_cap_rank }));
}
async function getTrending() {
  const j = await getJSON('https://api.coingecko.com/api/v3/search/trending');
  return (j.coins || []).slice(0, 10).map((c, i) => { const it = c.item || {}; const d = it.data || {}; return { rank: i + 1, id: it.id, sym: String(it.symbol || '').toUpperCase(), name: it.name, mcRank: it.market_cap_rank || null, price: numOrNull(d.price), d1: d.price_change_percentage_24h ? numOrNull(d.price_change_percentage_24h.usd) : null, url: 'https://www.coingecko.com/en/coins/' + encodeURIComponent(it.id || '') }; });
}

// ---------- perps (Hyperliquid public data) ----------
function shapePerps(j) {
  const u = (j && j[0] && j[0].universe) || [], c = (j && j[1]) || [];
  return u.map((x, i) => {
    const ctx = c[i] || {}, px = num(ctx.markPx), prev = num(ctx.prevDayPx);
    return { name: x.name, delisted: !!x.isDelisted, lev: x.maxLeverage, px, chg: prev ? ((px - prev) / prev) * 100 : null, vol: num(ctx.dayNtlVlm), oi: num(ctx.openInterest) * px, fundYr: num(ctx.funding) * 24 * 365 * 100 };
  }).filter((p) => !p.delisted && p.px > 0);
}
async function getPerps() { return shapePerps(await getJSON('https://api.hyperliquid.xyz/info', { method: 'POST', body: JSON.stringify({ type: 'metaAndAssetCtxs' }), headers: { 'Content-Type': 'application/json' } })); }
function perpStats(perps) {
  if (!perps.length) return null;
  const oi = perps.reduce((a, p) => a + p.oi, 0), vol = perps.reduce((a, p) => a + p.vol, 0);
  const big = perps.filter((p) => p.oi >= 5e6);
  const weighted = oi ? perps.reduce((a, p) => a + p.fundYr * p.oi, 0) / oi : 0;
  const by = Object.fromEntries(perps.map((p) => [p.name, p]));
  return {
    count: perps.length, oi, vol, fundAvg: weighted,
    longsPay: big.length ? Math.round((big.filter((p) => p.fundYr > 0).length / big.length) * 100) : null,
    btc: by.BTC ? { px: by.BTC.px, chg: by.BTC.chg, fundYr: by.BTC.fundYr, oi: by.BTC.oi } : null,
    eth: by.ETH ? { px: by.ETH.px, chg: by.ETH.chg, fundYr: by.ETH.fundYr, oi: by.ETH.oi } : null,
    topOi: perps.slice().sort((a, b) => b.oi - a.oi).slice(0, 12),
    movers: big.slice().sort((a, b) => Math.abs(b.chg || 0) - Math.abs(a.chg || 0)).slice(0, 8),
    crowdedLong: big.slice().sort((a, b) => b.fundYr - a.fundYr).slice(0, 5),
    crowdedShort: big.slice().sort((a, b) => a.fundYr - b.fundYr).slice(0, 5)
  };
}

// ---------- paid hype (DEX Screener boosts) ----------
async function getBoosts(n = 12) {
  const j = await getJSON('https://api.dexscreener.com/token-boosts/top/v1');
  const list = (Array.isArray(j) ? j : []).slice(0, n).map((b) => ({ chain: String(b.chainId || ''), addr: String(b.tokenAddress || ''), amount: num(b.totalAmount || b.amount), url: b.url || ('https://dexscreener.com/' + b.chainId + '/' + b.tokenAddress) }));
  // Add the token's name, age and pool size from its biggest trading pair.
  const byChain = {};
  list.forEach((b) => { (byChain[b.chain] = byChain[b.chain] || []).push(b.addr); });
  await Promise.all(Object.entries(byChain).map(async ([chain, addrs]) => {
    try {
      const pairs = await getJSON('https://api.dexscreener.com/tokens/v1/' + encodeURIComponent(chain) + '/' + addrs.slice(0, 30).map(encodeURIComponent).join(','), { timeout: 8000 });
      for (const b of list.filter((x) => x.chain === chain)) {
        const mine = (Array.isArray(pairs) ? pairs : []).filter((p) => p.baseToken && String(p.baseToken.address).toLowerCase() === b.addr.toLowerCase()).sort((a, c) => num(c.liquidity && c.liquidity.usd) - num(a.liquidity && a.liquidity.usd));
        const p = mine[0]; if (!p) continue;
        b.name = p.baseToken.name; b.sym = p.baseToken.symbol; b.price = numOrNull(p.priceUsd); b.liq = num(p.liquidity && p.liquidity.usd); b.fdv = num(p.fdv || p.marketCap);
        b.d1 = p.priceChange ? numOrNull(p.priceChange.h24) : null; b.created = p.pairCreatedAt || null;
      }
    } catch (e) { /* names are optional */ }
  }));
  return list;
}
function boostStats(list, now = Date.now()) {
  if (!list.length) return null;
  const ages = list.filter((b) => b.created).map((b) => (now - b.created) / (24 * H));
  const liqs = list.filter((b) => b.liq != null && b.name).map((b) => b.liq).sort((a, b) => a - b);
  return { count: list.length, units: list.reduce((a, b) => a + b.amount, 0), newer7d: ages.filter((a) => a < 7).length, withAge: ages.length, medianLiq: liqs.length ? liqs[Math.floor(liqs.length / 2)] : null, chains: [...new Set(list.map((b) => b.chain))] };
}

// ---------- bets (Polymarket, crypto questions) ----------
function shapeEvent(e) {
  let lead = null;
  const ms = (e.markets || []).filter((m) => !m.closed);
  for (const m of ms) {
    try {
      const outs = JSON.parse(m.outcomes || '[]'), prices = JSON.parse(m.outcomePrices || '[]');
      if (ms.length > 1) { const yes = parseFloat(prices[0]); if (isFinite(yes) && (!lead || yes > lead.p)) lead = { name: m.groupItemTitle || m.question, p: yes }; }
      else outs.forEach((o, i) => { const p = parseFloat(prices[i]); if (isFinite(p) && (!lead || p > lead.p)) lead = { name: o, p }; });
    } catch (x) { /* skip odd markets */ }
  }
  return { title: String(e.title || ''), url: 'https://polymarket.com/event/' + encodeURIComponent(e.slug || ''), vol24: num(e.volume24hr), vol: num(e.volume), end: e.endDate || null, lead };
}
async function getBets(n = 15) {
  const j = await getJSON('https://gamma-api.polymarket.com/events?tag_slug=crypto&active=true&closed=false&order=volume24hr&ascending=false&limit=30');
  return (Array.isArray(j) ? j : []).map(shapeEvent).filter((b) => b.title && b.lead).slice(0, n);
}

// ---------- headlines and buzz ----------
const FEEDS = [['The Block', 'https://www.theblock.co/rss.xml'], ['CoinDesk', 'https://www.coindesk.com/arc/outboundfeeds/rss/'], ['Decrypt', 'https://decrypt.co/feed'], ['Cointelegraph', 'https://cointelegraph.com/rss']];
const decode = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = xml.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i')); return m ? decode(m[1]) : ''; };
function parseRss(xml, src, now = Date.now()) {
  const items = xml.split(/<item[\s>]/i).slice(1);
  if (!items.length) throw new Error('empty feed');
  return items.map((it) => {
    let link = tag(it, 'link');
    if (!/^https?:/.test(link)) { const m = it.match(/<link[^>]*href="([^"]+)"/i); link = m ? m[1] : (tag(it, 'guid') || ''); }
    const t = Date.parse(tag(it, 'pubDate') || tag(it, 'dc:date') || tag(it, 'published'));
    return { src, title: tag(it, 'title'), url: link, t: isFinite(t) ? Math.min(t, now) : now };
  }).filter((i) => i.title && /^https?:\/\//.test(i.url));
}
async function getHeadlines(status) {
  const res = await Promise.allSettled(FEEDS.map(async ([name, url]) => parseRss(await getText(url), name)));
  const seen = new Set(), out = [];
  res.forEach((r, i) => { status[FEEDS[i][0]] = r.status === 'fulfilled' ? r.value.length + ' headlines' : 'unavailable'; if (r.status === 'fulfilled') r.value.forEach((p) => { const k = p.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 70); if (!seen.has(k)) { seen.add(k); out.push(p); } }); });
  if (!out.length) throw new Error('all news feeds failed');
  return out.sort((a, b) => b.t - a.t);
}
// Words that are also coin names or tickers but usually mean something else in a headline.
const AMBIGUOUS = new Set(['ONE', 'NEAR', 'GAS', 'SUN', 'TON', 'CORE', 'FLOW', 'MOVE', 'SAFE', 'STORY', 'PUMP', 'TRUMP', 'MAGIC', 'BEAM', 'ROSE', 'BLUR', 'APE', 'LINK', 'DOT', 'SAND', 'HOT', 'JUP', 'W', 'S', 'IP', 'ME', 'OM', 'KAS', 'ICP', 'ENA', 'PEOPLE', 'ACT', 'AI', 'ANKR', 'ZRO', 'OP', 'ARB', 'TAO', 'XDC', 'HYPE', 'VIRTUAL', 'POL', 'WLD', 'FORM', 'PENGU', 'BONK', 'WIF']);
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function coinMatchers(coins) {
  return coins.slice(0, 80).map((c) => {
    const parts = [];
    if (c.name && c.name.length >= 4 && !AMBIGUOUS.has(c.name.toUpperCase())) parts.push(reEsc(c.name));
    if (c.sym.length >= 3 && !AMBIGUOUS.has(c.sym)) parts.push(reEsc(c.sym));
    if (c.sym === 'BTC') parts.push('bitcoin'); if (c.sym === 'ETH') parts.push('ether(?:eum)?');
    return parts.length ? { c, re: new RegExp('(^|[^A-Za-z0-9$])\\$?(' + parts.join('|') + ')(?![A-Za-z0-9])', c.name.length >= 4 ? 'i' : '') } : null;
  }).filter(Boolean);
}
function buzzBoard(headlines, coins, now = Date.now(), windowH = 24) {
  const ms = coinMatchers(coins), rows = new Map();
  for (const h of headlines) {
    const age = now - h.t; if (age > windowH * H) continue;
    h.coins = h.coins || [];
    for (const m of ms) if (m.re.test(h.title)) { h.coins.push(m.c.sym); const r = rows.get(m.c.sym) || { ...m.c, mentions: 0, recent: 0, heads: [] }; r.mentions++; if (age <= windowH / 4 * H) r.recent++; if (r.heads.length < 3) r.heads.push({ title: h.title, url: h.url, src: h.src }); rows.set(m.c.sym, r); }
  }
  return [...rows.values()].sort((a, b) => b.mentions - a.mentions || b.mcap - a.mcap).slice(0, 12);
}

// ---------- everything for the page ----------
async function getPulse() {
  const status = {};
  const run = async (name, p, msg) => { try { const v = await p; status[name] = msg(v); return v; } catch (e) { status[name] = 'unavailable'; return null; } };
  const [cats, markets, trending, perps, boosts, bets, heads] = await Promise.all([
    run('CoinGecko narratives', getCategories(), (v) => v.length + ' categories'),
    run('CoinGecko prices', getMarkets(), (v) => v.length + ' coins'),
    run('CoinGecko trending', getTrending(), (v) => v.length + ' coins'),
    run('Hyperliquid perps', getPerps(), (v) => v.length + ' markets'),
    run('DEX Screener boosts', getBoosts(), (v) => v.length + ' boosted tokens'),
    run('Polymarket', getBets(), (v) => v.length + ' crypto markets'),
    getHeadlines(status).catch(() => [])
  ]);
  const narr = cats ? narrativeLists(cats) : null;
  const buzz = markets && heads.length ? buzzBoard(heads, markets) : [];
  return {
    updated: new Date().toISOString(),
    narratives: narr, trending: trending || [], buzz,
    perps: perps ? perpStats(perps) : null,
    boosts: boosts || [], boostStats: boosts ? boostStats(boosts) : null,
    bets: bets || [],
    news: heads.slice(0, 60).map(({ t, src, title, url, coins }) => ({ t, src, title, url, coins: (coins || []).slice(0, 3) })),
    status
  };
}

// ---------- The Weekly Block section ----------
const money = (x) => (x == null || !isFinite(x) ? 'n/a' : x >= 1e9 ? '$' + (x / 1e9).toFixed(1) + ' billion' : x >= 1e6 ? '$' + (x / 1e6).toFixed(1) + ' million' : '$' + Math.round(x).toLocaleString('en-US'));
const sign = (x) => (x == null || !isFinite(x) ? 'n/a' : (x >= 0 ? '+' : '') + x.toFixed(1) + '%');
function weeklyLines(p, site = 'https://www.cryptokokua.com') {
  if (!p) return [];
  const L = [];
  const n = p.narratives;
  if (n && n.hottest.length) {
    L.push('HOTTEST NARRATIVES', `The crypto stories with the biggest moves in the last 24 hours. ${n.up} narratives were up and ${n.down} were down.`);
    for (const c of n.hottest.slice(0, 3)) L.push(`- ${c.name}: ${sign(c.chg)} (about ${money(c.mcap)} in all)`);
    const b = n.busiest[0]; if (b) L.push(`Busiest by trading: ${b.name}, about ${money(b.vol)} traded in a day.`);
    L.push('');
  }
  const s = p.perps;
  if (s && s.btc) {
    const f = s.btc.fundYr;
    const mood = f > 15 ? 'Traders betting on higher prices are paying a lot to stay in, a sign the trade is crowded.' : f > 0 ? 'Traders betting on higher prices are paying a small fee to those betting lower, which is normal.' : 'Traders betting on lower prices are paying, which means more people are betting on a drop.';
    L.push('PERPS MOOD', `On Hyperliquid, bitcoin funding is ${sign(f)} a year. ${mood} In about ${s.longsPay}% of the bigger markets, buyers are the ones paying.`, '');
  }
  if (p.bets && p.bets.length) {
    L.push('WHERE PEOPLE BET');
    for (const b of p.bets.slice(0, 3)) L.push(`- ${b.title}: the crowd says ${b.lead.name}, ${Math.round(b.lead.p * 100)}% (${b.url})`);
    L.push('Betting odds are the crowd\'s guess, not a promise.', '');
  }
  const bs = p.boostStats;
  if (bs && bs.count) {
    L.push('PAID HYPE WATCH', `${bs.count} tokens are paying DEX Screener for extra attention right now${bs.withAge ? `, and ${bs.newer7d} of them are less than a week old` : ''}. Paid boosts buy a spot on the trending list. They say nothing about whether a coin is any good, and many brand-new boosted coins crash. See the list and how to spot paid hype: ${site}/pulse#hype`, '');
  }
  if (L.length) L.push(`See the full Crypto Pulse, updated through the day: ${site}/pulse`, '');
  return L;
}
async function weeklyPulse() {
  const [cats, perps, bets, boosts] = await Promise.all([getCategories().catch(() => null), getPerps().catch(() => null), getBets(5).catch(() => null), getBoosts().catch(() => null)]);
  return { narratives: cats ? narrativeLists(cats) : null, perps: perps ? perpStats(perps) : null, bets: bets || [], boostStats: boosts ? boostStats(boosts) : null };
}

module.exports = { getPulse, weeklyPulse, weeklyLines, shapeCategories, narrativeLists, shapePerps, perpStats, boostStats, shapeEvent, parseRss, buzzBoard, coinMatchers };
