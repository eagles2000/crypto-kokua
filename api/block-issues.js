// The Weekly Block archive.
//   /issues            -> list of past issues (HTML)   (rewrite to ?html=1)
//   /issues/2026-12-26 -> one issue (HTML)             (rewrite to ?slug=...)
//   /api/block-issues  -> recent issues as JSON, for the newsletter page
const { listOpen, listIssues, getIssue, isHeading, SITE } = require('../lib/block-mail.js');

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nice = (iso) => new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'Pacific/Honolulu' });

function issueToHtml(text) {
  const out = []; let list = false;
  const close = () => { if (list) { out.push('</ul>'); list = false; } };
  const link = (s) => esc(s).replace(/(https?:\/\/[^\s)]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { close(); continue; }
    if (line === 'THE WEEKLY BLOCK' || /^Crypto Kōkua, /.test(line)) continue;
    if (/^- /.test(line)) { if (!list) { out.push('<ul class="list">'); list = true; } out.push(`<li>${link(line.slice(2))}</li>`); continue; }
    close();
    if (isHeading(line)) out.push(`<h2 style="margin-top:28px">${esc(line.charAt(0) + line.slice(1).toLowerCase())}</h2>`);
    else if (/:$/.test(line)) out.push(`<h3 style="margin-top:16px">${esc(line.slice(0, -1))}</h3>`);
    else out.push(`<p style="margin-top:10px">${link(line)}</p>`);
  }
  close();
  return out.join('\n');
}

const signup = `<div class="box" style="margin-top:32px"><b>Get The Weekly Block free every Friday.</b> The week in crypto in about three minutes: prices, market mood, whale watch, hacks and scams, headlines and one lesson. <a href="/weekly.html">Sign up free</a>.</div>`;
const disclaimer = `<p class="small mut" style="margin-top:20px">Crypto Kōkua is education, not financial advice. Crypto is volatile and you can lose money. Headlines belong to their publishers.</p>`;

function shell({ title, description, path, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${SITE}${path}">
<meta name="theme-color" content="#0b0a0f">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/site.css?v=31">
<script>try{var t=localStorage.getItem('ck-theme');if(t)document.documentElement.dataset.ck=t}catch(e){}</script>
</head>
<body>
<main id="main">
${body}
</main>
<script src="/js/data.js?v=31"></script>
<script src="/js/site.js?v=31"></script>
</body>
</html>`;
}
function html(res, status, body, cache = 600) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', `public, s-maxage=${cache}, stale-while-revalidate=${cache * 24}`);
  res.status(status).send(body);
}

module.exports = async (req, res) => {
  const q = req.query || {};
  let issues = [];
  try { if (listOpen()) issues = await listIssues(); } catch (e) { issues = []; }

  if (q.slug) {
    const slug = String(q.slug);
    let issue = null;
    try { if (listOpen()) issue = await getIssue(slug); } catch (e) { issue = null; }
    if (!issue) return html(res, 404, shell({ title: 'Issue not found · The Weekly Block', description: 'That issue of The Weekly Block was not found.', path: '/issues/' + esc(slug), body: `<section class="hero t-night"><div class="wrap"><span class="kicker">The Weekly Block</span><h1>Issue not found</h1><p class="lead" style="margin-top:16px">See <a href="/issues">all past issues</a>.</p></div></section>` }), 60);
    const i = issues.findIndex((x) => x.slug === slug), newer = i > 0 ? issues[i - 1] : null, older = i >= 0 ? issues[i + 1] : null;
    const body = `<section class="hero t-night"><div class="wrap"><span class="kicker">The Weekly Block · ${esc(nice(issue.sent))}</span><h1>${esc(issue.subject)}</h1></div></section>
<section class="band t-sand"><div class="wrap" style="max-width:780px">
${issueToHtml(issue.text)}
<p class="small mut" style="margin-top:22px">Numbers in this issue were current when it was sent. For today's prices, see <a href="/markets.html">Markets</a>.</p>
<div class="btns" style="justify-content:space-between">${older ? `<a class="btn ghost" href="/issues/${older.slug}">← Older issue</a>` : '<span></span>'}${newer ? `<a class="btn" href="/issues/${newer.slug}">Newer issue →</a>` : ''}</div>
${signup}${disclaimer}</div></section>`;
    return html(res, 200, shell({ title: `${issue.subject} · Crypto Kōkua`, description: `The Weekly Block for ${nice(issue.sent)}: crypto prices, market mood, whale watch, hacks and scams, and headlines in plain English.`, path: '/issues/' + slug, body }), 3600);
  }

  if (q.html) {
    const body = `<section class="hero t-night"><div class="wrap"><span class="kicker">Newsletter archive</span><h1>The Weekly Block: past issues</h1><p class="lead" style="margin-top:16px">Every Friday, the week in crypto in about three minutes.</p><div class="btns"><a class="btn" href="/weekly.html">Get it free by email</a></div></div></section>
<section class="band t-sand"><div class="wrap" style="max-width:780px">
${issues.length ? `<ul class="list">${issues.map((x) => `<li><a href="/issues/${x.slug}"><b>${esc(x.subject)}</b></a> <span class="mut small">${esc(nice(x.sent))}</span></li>`).join('')}</ul>` : '<p class="mut">The first issue is on its way. Sign up to get it by email.</p>'}
${disclaimer}</div></section>`;
    return html(res, 200, shell({ title: 'The Weekly Block archive · Crypto Kōkua', description: 'Past issues of The Weekly Block, a free weekly crypto newsletter: prices, whale watch, hacks and scams, and headlines in plain English.', path: '/issues', body }), 600);
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
  return res.status(200).send(JSON.stringify({ open: listOpen(), issues: issues.slice(0, 20) }));
};
