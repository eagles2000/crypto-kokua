// Vercel serverless function: Crypto Pulse at /api/pulse.
// Crypto narratives, buzz, Hyperliquid perps, Polymarket bets, DEX Screener paid boosts and headlines.
// Cached by Vercel for 20 minutes so the free data sources are not called on every visit.
const { getPulse } = require('../lib/pulse.js');

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  try {
    const p = await getPulse();
    const ok = !!(p.narratives || p.perps || p.news.length);
    res.setHeader('Cache-Control', ok ? 's-maxage=1200, stale-while-revalidate=3600' : 's-maxage=60');
    res.status(ok ? 200 : 502).send(JSON.stringify(ok ? p : { error: 'Data sources unavailable', status: p.status }));
  } catch (e) {
    res.setHeader('Cache-Control', 's-maxage=60');
    res.status(502).send(JSON.stringify({ error: 'Could not build Crypto Pulse' }));
  }
};
