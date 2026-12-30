// Vercel serverless function: /api/live?feed=tide | whales | niches
// One function serves all three pages, which keeps the site inside Vercel's free-plan function limit.
const live = require('../lib/live.js');
const FEEDS = {
  tide: { run: () => live.gauge(), keep: 3600 },
  whales: { run: () => live.whales(), keep: 900 },
  niches: { run: (q) => live.niches(q.draft === '1'), keep: 1800 }
};
module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  const q = req.query || {}, f = Object.prototype.hasOwnProperty.call(FEEDS, q.feed) ? FEEDS[q.feed] : null;
  if (!f) { res.status(400).send(JSON.stringify({ error: 'Unknown feed' })); return; }
  try {
    const d = await f.run(q);
    const thin = q.feed === 'niches' && !d.btc;
    res.setHeader('Cache-Control', thin ? 's-maxage=60' : `s-maxage=${f.keep}, stale-while-revalidate=${f.keep * 6}`);
    res.status(200).send(JSON.stringify(d));
  } catch (e) {
    console.error('live', q.feed, e.message);
    res.setHeader('Cache-Control', 's-maxage=60');
    res.status(502).send(JSON.stringify({ error: 'Live data is unavailable right now' }));
  }
};
