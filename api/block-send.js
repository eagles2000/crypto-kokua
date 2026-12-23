// Sends The Weekly Block by hand from the editor page. Protected by ADMIN_KEY (a password only you know, set in Vercel).
// POST { key, subject, body, mode: 'test' | 'all' | 'archive' | 'note', note, force }    GET ?key=... returns the status.
const crypto = require('node:crypto');
const { listOpen, mailOpen, redis, emailFor, sendBatch, saveIssue, getNote, setNote, P, send, readBody } = require('../lib/block-mail.js');

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

module.exports = async (req, res) => {
  const admin = (process.env.ADMIN_KEY || '').trim();
  const body = readBody(req);
  const key = String((req.method === 'GET' ? (req.query || {}).key : body.key) || '').trim();
  if (!admin) return send(res, 503, { error: 'Set ADMIN_KEY in Vercel first.' });
  if (!key || !same(key, admin)) return send(res, 401, { error: 'Wrong editor password.' });
  if (!listOpen()) return send(res, 503, { error: 'The subscriber list is not connected yet (KV settings in Vercel).' });
  try {
    const list = (await redis(['SMEMBERS', P + 'subscribers'])) || [];
    const last = await redis(['GET', P + 'lastSent']);
    if (req.method === 'GET') return send(res, 200, { count: list.length, mail: mailOpen(), lastSent: last || null, auto: !!process.env.CRON_SECRET, note: await getNote() });
    if (body.mode === 'note') { const saved = await setNote(body.note); return send(res, 200, { ok: true, note: saved }); }
    const subject = String(body.subject || '').trim().slice(0, 150), text = String(body.body || '').trim();
    if (!subject || text.length < 50) return send(res, 400, { error: 'Add a subject and the newsletter text.' });
    if (/\[[^\]]{3,}\]/.test(text)) return send(res, 400, { error: 'The draft still has [bracketed] notes to fill in or delete.' });
    if (body.mode === 'archive') return send(res, 200, { ok: true, archived: await saveIssue(subject, text) });
    if (!mailOpen()) return send(res, 503, { error: 'Set RESEND_API_KEY in Vercel first.' });
    if (body.mode === 'test') {
      const to = process.env.ADMIN_EMAIL || 'shakasoftware1@gmail.com';
      await sendBatch([emailFor(to, '[TEST] ' + subject, text)]);
      return send(res, 200, { ok: true, sent: 1, to });
    }
    if (body.mode !== 'all') return send(res, 400, { error: 'Unknown mode.' });
    if (last && Date.now() - Date.parse(last) < 20 * 3600e3 && !body.force) return send(res, 409, { error: 'An issue already went out in the last 20 hours. Check before sending again.' });
    if (!list.length) return send(res, 400, { error: 'No subscribers yet.' });
    let sent = 0; const failed = [];
    for (let i = 0; i < list.length; i += 100) {
      const chunk = list.slice(i, i + 100);
      try { await sendBatch(chunk.map((to) => emailFor(to, subject, text))); sent += chunk.length; }
      catch (e) { failed.push(String(e.message || e)); break; } // stop on the first failure (often the daily limit)
    }
    let archived = null;
    if (sent) {
      await redis(['SET', P + 'lastSent', new Date().toISOString()]);
      if (body.archive !== false) { try { archived = await saveIssue(subject, text); } catch (e) { /* sending still counts */ } }
    }
    return send(res, failed.length ? 207 : 200, { ok: !failed.length, sent, total: list.length, archived, error: failed[0] || null });
  } catch (e) {
    return send(res, 502, { error: String(e.message || e) });
  }
};
