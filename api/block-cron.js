// Sends The Weekly Block automatically every Friday morning, Hawaiʻi time (Vercel Cron, see vercel.json).
// Turned on by setting CRON_SECRET in Vercel. Vercel sends it with each scheduled run, so nobody else can trigger a send.
// Uses the editor's saved note for the week if there is one; otherwise a summary written from the week's numbers.
const { listOpen, mailOpen, redis, emailFor, sendBatch, saveIssue, getNote, clearNote, P, SITE, send } = require('../lib/block-mail.js');
const { getBlock } = require('../lib/block-data.js');

module.exports = async (req, res) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return send(res, 503, { error: 'Automatic sending is off. Set CRON_SECRET in Vercel to turn it on.' });
  if ((req.headers || {}).authorization !== `Bearer ${secret}`) return send(res, 401, { error: 'Not allowed.' });
  if (!listOpen() || !mailOpen()) return send(res, 503, { error: 'List or email sending is not connected.' });
  try {
    const last = await redis(['GET', P + 'lastSent']);
    if (last && Date.now() - Date.parse(last) < 20 * 3600e3) return send(res, 200, { skipped: 'An issue already went out in the last 20 hours.' });
    const list = (await redis(['SMEMBERS', P + 'subscribers'])) || [];
    if (!list.length) return send(res, 200, { skipped: 'No subscribers yet.' });
    const saved = await getNote();
    const w = await getBlock({ note: saved });
    if (/\[[^\]]{3,}\]/.test(w.draft)) return send(res, 500, { error: 'Draft still had a placeholder; not sent.' });
    if (w.sources.coins < 5) return send(res, 502, { error: 'Too little price data this run; not sent.' }); // never send a mostly empty issue
    const subject = 'The Weekly Block: ' + new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Pacific/Honolulu' });
    let sent = 0, error = null;
    for (let i = 0; i < list.length; i += 100) {
      const chunk = list.slice(i, i + 100);
      try { await sendBatch(chunk.map((to) => emailFor(to, subject, w.draft))); sent += chunk.length; }
      catch (e) { error = String(e.message || e); break; }
    }
    let archived = null;
    if (sent) {
      await redis(['SET', P + 'lastSent', new Date().toISOString()]);
      try { archived = await saveIssue(subject, w.draft); } catch (e) { /* sending still counts */ }
      if (saved) await clearNote();
    }
    const admin = process.env.ADMIN_EMAIL;
    if (admin) {
      const report = `THE WEEKLY BLOCK WENT OUT\n\nSent to ${sent} of ${list.length} subscribers.${error ? `\nStopped early: ${error}` : ''}\n${archived ? `Published at ${SITE}/issues/${archived}` : ''}\nNote used: ${saved ? 'your saved note' : 'the automatic summary'}.\n\nNo action needed. Mahalo!`;
      try { await sendBatch([emailFor(admin, `[Report] ${subject}: sent to ${sent}`, report)]); } catch (e) { /* ignore */ }
    }
    return send(res, error ? 207 : 200, { sent, total: list.length, archived, error });
  } catch (e) {
    return send(res, 502, { error: String(e.message || e) });
  }
};
