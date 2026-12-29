// The Weekly Block: gathers the week's crypto numbers and headlines and writes the issue.
// Every source is optional. If one is down, that line is simply left out, so an issue is never broken.
const LESSONS = require('./block-lessons.js');
const { weeklyPulse, weeklyLines } = require('./pulse.js');

const UA = 'Mozilla/5.0 (compatible; CryptoKokua/1.0; +https://www.cryptokokua.com)';
const SITE = 'https://www.cryptokokua.com';

// [CoinGecko id, CoinPaprika id (backup source), display name, ticker]
const COINS = [
  ['bitcoin', 'btc-bitcoin', 'Bitcoin', 'BTC'],
  ['ethereum', 'eth-ethereum', 'Ethereum', 'ETH'],
  ['ripple', 'xrp-xrp', 'XRP', 'XRP'],
  ['solana', 'sol-solana', 'Solana', 'SOL'],
  ['binancecoin', 'bnb-binance-coin', 'BNB', 'BNB'],
  ['dogecoin', 'doge-dogecoin', 'Dogecoin', 'DOGE'],
  ['cardano', 'ada-cardano', 'Cardano', 'ADA'],
  ['chainlink', 'link-chainlink', 'Chainlink', 'LINK'],
  ['hedera-hashgraph', 'hbar-hedera-hashgraph', 'Hedera', 'HBAR'],
  ['kaspa', 'kas-kaspa', 'Kaspa', 'KAS']
];

async function getJSON(url, timeout = 12000) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(timeout) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r.json();
}
async function getText(url, timeout = 12000) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(timeout) });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r.text();
}
const safe = (p) => p.then((v) => v, () => null);

// ---------- prices ----------
async function coinsGecko() {
  const ids = COINS.map((c) => c[0]).join(',');
  const j = await getJSON(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&price_change_percentage=24h,7d,30d`);
  const by = Object.fromEntries(j.map((c) => [c.id, c]));
  return COINS.map(([g, , name, sym]) => {
    const c = by[g];
    return c ? { name, sym, price: c.current_price, d7: c.price_change_percentage_7d_in_currency, d30: c.price_change_percentage_30d_in_currency } : { name, sym, error: true };
  });
}
async function coinsPaprika() {
  const out = await Promise.all(COINS.map(async ([, p, name, sym]) => {
    try { const j = await getJSON(`https://api.coinpaprika.com/v1/tickers/${p}`); const u = j.quotes.USD; return { name, sym, price: u.price, d7: u.percent_change_7d, d30: u.percent_change_30d }; }
    catch (e) { return { name, sym, error: true }; }
  }));
  return out;
}
async function getCoins() {
  try { const c = await coinsGecko(); if (c.filter((x) => !x.error).length >= 5) return c; } catch (e) { /* fall back */ }
  return coinsPaprika();
}

async function getGlobal() {
  try {
    const j = await getJSON('https://api.coingecko.com/api/v3/global');
    return { cap: j.data.total_market_cap.usd, btcDom: j.data.market_cap_percentage.btc, ethDom: j.data.market_cap_percentage.eth };
  } catch (e) {
    const j = await getJSON('https://api.coinpaprika.com/v1/global');
    return { cap: j.market_cap_usd, btcDom: j.bitcoin_dominance_percentage };
  }
}

async function getFearGreed() {
  const j = await getJSON('https://api.alternative.me/fng/?limit=8');
  const d = j.data || [];
  if (!d.length) return null;
  return { now: +d[0].value, nowLabel: d[0].value_classification, week: d[7] ? +d[7].value : null, weekLabel: d[7] ? d[7].value_classification : null };
}

async function getStablecoins() {
  const j = await getJSON('https://stablecoins.llama.fi/stablecoincharts/all', 15000);
  const tot = (row) => { const o = row.totalCirculatingUSD || row.totalCirculating || {}; return Object.values(o).reduce((a, b) => a + (+b || 0), 0); };
  if (!Array.isArray(j) || j.length < 8) return null;
  const now = tot(j[j.length - 1]), week = tot(j[j.length - 8]);
  return { now, change: now - week };
}

async function getHacks() {
  const j = await getJSON('https://api.llama.fi/hacks', 15000);
  if (!Array.isArray(j)) return null;
  const since = Date.now() / 1000 - 7 * 86400;
  const week = j.filter((h) => +h.date >= since).sort((a, b) => (b.amount || 0) - (a.amount || 0));
  return { count: week.length, total: week.reduce((a, h) => a + (+h.amount || 0), 0), top: week.slice(0, 3).map((h) => ({ name: h.name, amount: +h.amount || 0, how: h.technique || h.classification || '' })) };
}

// ---------- headlines (Google News RSS, past 7 days) ----------
const TOPICS = {
  whales: { label: 'Whale watch', q: '("crypto whale" OR "bitcoin whale" OR "XRP whale" OR "ethereum whale" OR "whale wallet" OR "Whale Alert" OR Lookonchain OR "large holders" crypto)' },
  security: { label: 'Security', q: '(crypto OR DeFi OR exchange OR wallet) (hack OR exploit OR stolen OR drained OR phishing OR scam)' },
  etfs: { label: 'Crypto ETFs', q: '("bitcoin ETF" OR "ether ETF" OR "XRP ETF" OR "solana ETF" OR "crypto ETF") (flows OR inflows OR outflows OR approval OR launch)' },
  policy: { label: 'Rules and regulation', q: '(SEC OR CFTC OR Congress OR "market structure" OR "stablecoin law" OR "GENIUS Act" OR "CLARITY Act") crypto' },
  markets: { label: 'Markets', q: '(bitcoin OR ethereum OR XRP OR solana) (price OR rally OR selloff OR "all-time high")' },
  companies: { label: 'Big moves', q: '(Coinbase OR Ripple OR Strategy OR BlackRock OR Kraken OR Circle OR Tether) crypto' }
};
const decode = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = xml.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i')); return m ? decode(m[1]) : ''; };
async function getNews(topic, limit = 5, used = new Set()) {
  const t = TOPICS[topic];
  const url = 'https://news.google.com/rss/search?q=' + encodeURIComponent(`${t.q} when:7d`) + '&hl=en-US&gl=US&ceid=US:en';
  const xml = await getText(url);
  const out = [];
  for (const it of xml.split(/<item[\s>]/i).slice(1)) {
    let src = tag(it, 'source');
    let title = tag(it, 'title');
    if (src && title.endsWith(' - ' + src)) title = title.slice(0, -(src.length + 3)).trim();
    const key = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 60);
    if (!title || used.has(key) || /price prediction|prediction:|forecast|could (soar|explode|hit|reach)|to the moon|100x/i.test(title)) continue; // skip clickbait
    src = src.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    used.add(key);
    out.push({ title, source: src, link: tag(it, 'link'), date: tag(it, 'pubDate') });
    if (out.length >= limit) break;
  }
  return out;
}

// ---------- writing ----------
const money = (x) => {
  if (x == null || !isFinite(x)) return 'n/a';
  if (x >= 1e12) return '$' + (x / 1e12).toFixed(2) + ' trillion';
  if (x >= 1e9) return '$' + (x / 1e9).toFixed(1) + ' billion';
  if (x >= 1e6) return '$' + (x / 1e6).toFixed(1) + ' million';
  return '$' + Math.round(x).toLocaleString('en-US');
};
const price = (x) => (x == null || !isFinite(x) ? 'n/a' : '$' + x.toLocaleString('en-US', x >= 100 ? { maximumFractionDigits: 0 } : x >= 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { minimumFractionDigits: 3, maximumFractionDigits: 4 }));
const sign = (x) => (x == null || !isFinite(x) ? 'n/a' : (x >= 0 ? '+' : '') + x.toFixed(1) + '%');

const TIPS = [
  'Never type your recovery phrase into a website, app or chat. No real company, support agent or wallet will ever ask for it.',
  'Bookmark your exchange and wallet sites and only use the bookmarks. Fake look-alike sites often show up first in search ads.',
  'Use an authenticator app for two-factor codes, not text messages. SIM-swap thieves can steal your phone number.',
  'If someone you met online offers to help you trade or "double" your crypto, it is a scam. Every time.',
  'Before sending a large amount, send a small test first and confirm it arrived.',
  'Check the first and last six characters of every address you paste. Clipboard malware can swap addresses.',
  'Revoke old token approvals you no longer use. Tools like revoke.cash show which apps can still move your coins.',
  'Big amounts belong in a hardware wallet you control, not on an exchange or in a browser wallet.',
  'Ignore "airdrop" tokens that suddenly appear in your wallet. Trying to sell them can lead you to a draining site.',
  'Tell one trusted person where your recovery phrase backup is kept, in case something happens to you.'
];

const weekIndex = (d = new Date()) => Math.floor(d.getTime() / (7 * 864e5));
const lessonOfWeek = (d) => LESSONS[weekIndex(d) % LESSONS.length];

// A plain-English summary written only from the numbers (no guessing, no predictions).
function autoNote(coins, fg) {
  const by = Object.fromEntries((coins || []).filter((c) => !c.error).map((c) => [c.sym, c]));
  const out = [];
  const pc = (x) => Math.abs(x).toFixed(1) + '%';
  const b = by.BTC;
  if (b && b.d7 != null) {
    const a = Math.abs(b.d7);
    const lead = a < 1 ? 'Bitcoin was about flat this week' : b.d7 > 0 ? (a >= 7 ? 'Bitcoin had a big week up' : 'Bitcoin rose this week') : (a >= 7 ? 'Bitcoin had a rough week' : 'Bitcoin slipped this week');
    out.push(`${lead}, ${b.d7 >= 0 ? 'up' : 'down'} ${pc(b.d7)} to about ${price(b.price)}.`);
  }
  const others = ['ETH', 'XRP', 'SOL'].map((s) => by[s]).filter((c) => c && c.d7 != null);
  if (others.length) {
    const t = others.map((c) => `${c.name} ${c.d7 >= 0 ? 'gained' : 'lost'} ${pc(c.d7)}`);
    out.push((t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t.at(-1) : t[0]) + '.');
  }
  if (fg && fg.now != null) out.push(`The Fear and Greed Index ${fg.week != null ? `went from ${fg.week} to ${fg.now}` : `sits at ${fg.now}`}, which reads as "${fg.nowLabel}."`);
  out.push('One week is just noise for long-term holders. Keep your keys safe and your plan steady.');
  return out.join(' ');
}

function buildDraft({ coins, global, fg, stables, hacks, news, note, lesson, tip, pulse = null, date = new Date() }) {
  const L = [];
  const day = date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Pacific/Honolulu' });
  L.push('THE WEEKLY BLOCK', `Crypto Kōkua, ${day}`, '');
  L.push('Aloha, and welcome to The Weekly Block. Here is the week in crypto in plain English, in about three minutes.', '');
  L.push(note ? String(note).trim() : '[Your note here: what stood out to you in crypto this week.]', '');

  L.push('THE SCOREBOARD (past 7 days)');
  for (const c of coins.filter((x) => !x.error)) L.push(`- ${c.name === c.sym ? c.name : `${c.name} (${c.sym})`}: ${price(c.price)} (${sign(c.d7)} for the week, ${sign(c.d30)} for the month)`);
  L.push('');

  const mood = [];
  if (global && global.cap) mood.push(`- Whole crypto market: about ${money(global.cap)}`);
  if (global && global.btcDom) mood.push(`- Bitcoin dominance: ${global.btcDom.toFixed(1)}% of the whole market`);
  if (fg && fg.now != null) mood.push(`- Fear and Greed Index: ${fg.now} (${fg.nowLabel})${fg.week != null ? `. A week ago: ${fg.week} (${fg.weekLabel})` : ''}`);
  if (stables && stables.now) mood.push(`- Stablecoins in circulation: about ${money(stables.now)} (${stables.change >= 0 ? 'up' : 'down'} ${money(Math.abs(stables.change))} this week)`);
  if (mood.length) {
    L.push('MARKET MOOD', ...mood, '');
    if (fg && fg.now != null) L.push(`WHAT IT MEANS: The Fear and Greed Index runs from 0 (extreme fear) to 100 (extreme greed). Fear often shows up near bargains and greed near tops, but it is a mood reading, not a crystal ball.${stables && stables.change > 0 ? ' Growing stablecoin supply means more dollars are sitting on the sidelines inside crypto.' : ''}`, '');
  }

  L.push('WHALE WATCH');
  const wh = (news.whales || []).slice(0, 3);
  if (wh.length) for (const it of wh) L.push(`- ${it.title} (${it.source || 'news'})`);
  else L.push('- A quiet week for whale headlines.');
  L.push('Track big wallets yourself with Whale Alert (https://whale-alert.io), Lookonchain and Arkham (https://intel.arkm.com). Big coins moving onto an exchange can mean someone plans to sell; coins moving off an exchange usually mean holding. Neither is a guarantee.', '');

  L.push('SECURITY AND SCAMS');
  if (hacks && hacks.count) {
    L.push(`- Hacks tracked by DeFi Llama this week: ${hacks.count}, about ${money(hacks.total)} stolen in all.`);
    for (const h of hacks.top) L.push(`- ${h.name}: about ${money(h.amount)}${h.how ? ` (${h.how})` : ''}`);
  } else if (hacks) L.push('- DeFi Llama tracked no major hacks this week.');
  for (const it of (news.security || []).slice(0, 3)) L.push(`- ${it.title} (${it.source || 'news'})`);
  L.push('', `SAFETY TIP OF THE WEEK: ${tip}`, '');

  for (const line of weeklyLines(pulse, SITE)) L.push(line);

  L.push('HEADLINES WORTH KNOWING');
  for (const k of ['etfs', 'policy', 'markets', 'companies']) {
    const items = (news[k] || []).slice(0, 2);
    if (!items.length) continue;
    L.push(`${TOPICS[k].label}:`);
    for (const it of items) L.push(`- ${it.title} (${it.source || 'news'})`);
  }
  L.push('');
  L.push('ONE LESSON THIS WEEK', lesson ? `${lesson.title}: ${lesson.summary}\n${SITE}/learn.html#${lesson.id}` : `[Pick a lesson from ${SITE}/learn.html and add the link.]`, '');
  L.push('Mahalo for reading. See you next Friday.', '', 'Crypto Kōkua is education, not financial advice. Crypto is volatile and you can lose money. Do your own research and never share your recovery phrase.');
  return L.join('\n');
}

async function getBlock({ note = null, date = new Date() } = {}) {
  const used = new Set();
  const [coins, global, fg, stables, hacks, pulse] = await Promise.all([getCoins(), safe(getGlobal()), safe(getFearGreed()), safe(getStablecoins()), safe(getHacks()), safe(weeklyPulse())]);
  const news = {}, newsErr = {};
  for (const k of ['whales', 'security', 'etfs', 'policy', 'markets', 'companies']) { // in order, so a story only shows once
    try { news[k] = await getNews(k, 5, used); } catch (e) { news[k] = []; newsErr[k] = String(e.message || e).slice(0, 160); }
  }
  const auto = autoNote(coins, fg);
  const lesson = lessonOfWeek(date), tip = TIPS[weekIndex(date) % TIPS.length];
  const draft = buildDraft({ coins, global, fg, stables, hacks, news, note: note || auto, lesson, tip, pulse, date });
  return { coins, global, fg, stables, hacks, news, autoNote: auto, note: note || auto, lesson, draft, sources: { coins: coins.filter((c) => !c.error).length, global: !!global, fearGreed: !!fg, stablecoins: !!stables, hacks: !!hacks, news: Object.fromEntries(Object.entries(news).map(([k, v]) => [k, v.length])), newsErr } };
}

module.exports = { COINS, TOPICS, getBlock, buildDraft, autoNote, lessonOfWeek, money, price, sign };
