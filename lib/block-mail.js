// The Weekly Block: email helpers (Resend for sending, Upstash Redis for the list).
// Shares the same Upstash database and Resend account as Shaka Markets. Every key here starts
// with "block:", so the two newsletters never touch each other's subscribers or issues.
const crypto = require('node:crypto');

const SITE = process.env.SITE_URL || 'https://www.cryptokokua.com';
const NAME = 'The Weekly Block';
const P = 'block:';
const listOpen = () => !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
const mailOpen = () => !!process.env.RESEND_API_KEY;

async function redis(cmd) {
  const r = await fetch(process.env.KV_REST_API_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd), signal: AbortSignal.timeout(8000)
  });
  if (!r.ok) throw new Error('store ' + r.status);
  return (await r.json()).result;
}

// A per-address code so only the real recipient's link can unsubscribe them.
function token(email, secret = process.env.UNSUB_SECRET || process.env.KV_REST_API_TOKEN || 'kokua') {
  return crypto.createHmac('sha256', secret).update(P + String(email).toLowerCase()).digest('hex').slice(0, 32);
}
const unsubUrl = (email) => `${SITE}/api/block-subscribe?unsub=${encodeURIComponent(email)}&t=${token(email)}`;

// A heading is a line in capitals, optionally followed by a note in parentheses: "THE SCOREBOARD (past 7 days)".
const isHeading = (line) => { const head = line.replace(/\s*\(.*\)\s*$/, ''); return head.length >= 6 && /^[A-Z0-9 ,'&:?!.-]+$/.test(head) && /[A-Z]{3}/.test(head); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const linkify = (s) => esc(s).replace(/(https?:\/\/[^\s)]+)/g, '<a href="$1" style="color:#ff4a1c">$1</a>');

// Plain-text issue to a clean email. ALL CAPS lines become headings, "- " lines become bullets.
function draftToHtml(text, email) {
  const out = [];
  let list = false;
  const close = () => { if (list) { out.push('</ul>'); list = false; } };
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { close(); continue; }
    if (/^- /.test(line)) { if (!list) { out.push('<ul style="padding-left:20px;margin:6px 0 14px">'); list = true; } out.push(`<li style="margin:4px 0">${linkify(line.slice(2))}</li>`); continue; }
    close();
    if (line === 'THE WEEKLY BLOCK') continue;
    if (isHeading(line)) out.push(`<h2 style="font-size:15px;letter-spacing:.08em;color:#ff4a1c;margin:24px 0 6px">${esc(line)}</h2>`);
    else if (/:$/.test(line)) out.push(`<p style="margin:10px 0 2px"><b>${esc(line)}</b></p>`);
    else out.push(`<p style="margin:0 0 12px">${linkify(line)}</p>`);
  }
  close();
  const addr = process.env.MAILING_ADDRESS ? `<br>${esc(process.env.MAILING_ADDRESS)}` : '';
  const foot = email ? `You are getting this because you signed up at cryptokokua.com. <a href="${unsubUrl(email)}" style="color:#77707f">Unsubscribe</a> any time with one click.` : 'Test copy.';
  return `<!DOCTYPE html><html><body style="margin:0;background:#f4f2f6"><div style="max-width:620px;margin:0 auto;padding:24px 18px;font-family:Segoe UI,Arial,sans-serif;font-size:16px;line-height:1.6;color:#1b1922">
<div style="background:#0b0a0f;border-radius:14px;padding:18px 20px;margin-bottom:18px"><div style="font-size:26px;font-weight:800;color:#ffffff">The Weekly <span style="color:#ff4a1c">Block</span></div><div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#b9b3c4">Crypto Kōkua · The week in crypto, in plain English</div></div>
${out.join('\n')}
<p style="margin:22px 0"><a href="${SITE}" style="background:#ff4a1c;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:999px;font-weight:700">Open Crypto Kōkua</a></p>
<div style="border-top:1px solid #dcd7e3;padding-top:12px;font-size:12px;color:#77707f">${foot}<br>Crypto Kōkua by ShakaSoftware LLC, a veteran-owned business in Kapolei, Oʻahu, Hawaiʻi.${addr}<br>Education only, not financial advice. Crypto is volatile and you can lose money.</div>
</div></body></html>`;
}

function emailFor(to, subject, text) {
  return {
    from: process.env.NEWSLETTER_FROM || 'The Weekly Block <block@shakasoftware.com>',
    to: [to], subject,
    reply_to: process.env.NEWSLETTER_REPLY_TO || 'shakasoftware1@gmail.com',
    html: draftToHtml(text, to),
    text: `${text}\n\n---\nUnsubscribe: ${unsubUrl(to)}`,
    headers: { 'List-Unsubscribe': `<${unsubUrl(to)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
  };
}

// Resend batch endpoint: up to 100 emails per call.
async function sendBatch(emails) {
  const r = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(emails), signal: AbortSignal.timeout(25000)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j && (j.message || j.name)) || 'send ' + r.status);
  return j;
}

const WELCOME = `Aloha, and welcome to The Weekly Block.

Every Friday you will get the week in crypto in about three minutes: the scoreboard, the market mood, what the big whales are doing, the hacks and scams to watch out for, the headlines worth knowing, and one lesson.

WHILE YOU WAIT
- Start with the basics: ${SITE}/learn.html
- Check live prices: ${SITE}/markets.html
- Run the free privacy checkup: ${SITE}/privacy-checkup.html

Mahalo for joining. Just hit reply if you ever have a question or an idea for a lesson.`;

// ---------- issue archive ----------
function issueSlug(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Honolulu', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
async function saveIssue(subject, text, d = new Date()) {
  const slug = issueSlug(d);
  await redis(['SET', P + 'issue:' + slug, JSON.stringify({ slug, subject, text, sent: d.toISOString() })]);
  await redis(['ZADD', P + 'issues', String(d.getTime()), slug]);
  return slug;
}
async function listIssues(limit = 100) {
  const slugs = (await redis(['ZREVRANGE', P + 'issues', '0', String(limit - 1)])) || [];
  if (!slugs.length) return [];
  const raw = (await redis(['MGET', ...slugs.map((s) => P + 'issue:' + s)])) || [];
  return raw.map((r) => { try { const j = JSON.parse(r); return { slug: j.slug, subject: j.subject, sent: j.sent }; } catch (e) { return null; } }).filter(Boolean);
}
async function getIssue(slug) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(slug)) return null;
  const r = await redis(['GET', P + 'issue:' + slug]);
  try { return r ? JSON.parse(r) : null; } catch (e) { return null; }
}

// ---------- this week's note (optional; otherwise the automatic summary is used) ----------
async function getNote() { const r = await redis(['GET', P + 'note']); return r || null; }
async function setNote(text) {
  const t = String(text || '').trim().slice(0, 4000);
  if (!t) { await redis(['DEL', P + 'note']); return null; }
  await redis(['SET', P + 'note', t, 'EX', String(6 * 86400)]); // used once, within the next 6 days
  return t;
}
const clearNote = () => redis(['DEL', P + 'note']);

function send(res, status, body, cacheSeconds) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (cacheSeconds) res.setHeader('Cache-Control', `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds * 24}`);
  else res.setHeader('Cache-Control', 'no-store');
  res.status(status).send(JSON.stringify(body));
}
function readBody(req) {
  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  return body;
}

module.exports = { SITE, NAME, P, listOpen, mailOpen, redis, token, unsubUrl, isHeading, draftToHtml, emailFor, sendBatch, WELCOME, issueSlug, saveIssue, listIssues, getIssue, getNote, setNote, clearNote, send, readBody };
