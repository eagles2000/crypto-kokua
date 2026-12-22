// The Weekly Block signups. POST {email} subscribes. GET ?unsub=email&t=code unsubscribes. GET alone says if signups are open.
const { listOpen, mailOpen, redis, token, emailFor, sendBatch, WELCOME, P, send, readBody } = require('../lib/block-mail.js');

const validEmail = (e) => typeof e === 'string' && e.length <= 200 && /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(e);

function page(res, status, title, msg) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(status).send(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body style="font-family:Segoe UI,Arial,sans-serif;background:#0b0a0f;color:#f1eef5;display:flex;min-height:90vh;align-items:center;justify-content:center"><div style="max-width:460px;background:#17151d;border:1px solid #2b2833;border-radius:16px;padding:28px;text-align:center"><h1 style="color:#ff4a1c">${title}</h1><p>${msg}</p><p><a href="/" style="color:#ff4a1c">Back to Crypto Kōkua</a></p></div></body></html>`);
}

async function unsubscribe(email, t) {
  if (!validEmail(email) || t !== token(email)) return false;
  await redis(['SREM', P + 'subscribers', email]);
  await redis(['HSET', P + 'unsubscribed', email, new Date().toISOString()]);
  return true;
}

module.exports = async (req, res) => {
  const q = req.query || {};
  if (q.unsub) {
    const email = String(q.unsub).trim().toLowerCase();
    if (!listOpen()) return page(res, 503, 'Try again soon', 'Unsubscribe is down for a moment. Reply to any email and we will remove you by hand.');
    try {
      const ok = await unsubscribe(email, String(q.t || ''));
      if (req.method === 'POST') return send(res, ok ? 200 : 400, { ok }); // one-click unsubscribe from mail apps
      return ok ? page(res, 200, 'You are unsubscribed', `${email} will not get The Weekly Block anymore. Mahalo for reading.`) : page(res, 400, 'Link not valid', 'That unsubscribe link did not work. Reply to any email and we will remove you by hand.');
    } catch (e) { return page(res, 502, 'Try again soon', 'Something went wrong. Please try the link again in a minute.'); }
  }
  if (req.method === 'GET') return send(res, 200, { open: listOpen() });
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const body = readBody(req);
  if (body.website) return send(res, 200, { ok: true }); // bots fill the hidden field
  const email = String(body.email || '').trim().toLowerCase();
  if (!validEmail(email)) return send(res, 400, { error: 'Please enter a valid email address.' });
  if (!listOpen()) return send(res, 503, { error: 'not_open' });
  try {
    const added = await redis(['SADD', P + 'subscribers', email]);
    await redis(['HSET', P + 'joined', email, new Date().toISOString()]);
    await redis(['HDEL', P + 'unsubscribed', email]);
    let welcomed = false;
    if (added && mailOpen()) {
      try { await sendBatch([emailFor(email, 'Welcome to The Weekly Block', WELCOME)]); welcomed = true; } catch (e) { /* signup still counts */ }
    }
    return send(res, 200, { ok: true, already: added === 0, welcomed });
  } catch (e) {
    return send(res, 502, { error: 'Signup is down for a moment. Please try again later.' });
  }
};
