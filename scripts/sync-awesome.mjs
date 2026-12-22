import fs from 'node:fs';
import path from 'node:path';

const OWNER = 'buttercannfly';
const SITE_SCHEMA_VERSION = 2;
const DEFAULT_REMOTE_MCP_URL = 'https://awesome-directory-mcp.aipexassistant.workers.dev/mcp';
const FLAGSHIP_REPOS = ['awesome-mcp-servers', 'awesome-claude-code', 'awesome-ai-tools'];
const REPOS = [
  'awesome-mcp-servers',
  'awesome-claude-code',
  'awesome-ai-agents',
  'awesome-ai-tools',
  'awesome-ai-devtools',
  'awesome-games',
  'awesome-seo-tools',
  'awesome-ai-skills',
  'awesome-vibe-coding',
  'awesome-saas-directories',
  'awesome-chrome-extensions',
];
const MIN_ENTRIES_PER_REPO = 10;
const PAGES_DIR = process.cwd();
const FORCE_REBUILD = String(process.env.FORCE_REBUILD || '').toLowerCase() === 'true';
const TODAY = new Date().toISOString().slice(0, 10);
const NOW_RFC822 = new Date().toUTCString();

function setOutput(key, value) {
  const outFile = process.env.GITHUB_OUTPUT;
  if (outFile) {
    fs.appendFileSync(outFile, `${key}=${value}\n`, 'utf8');
  }
}

function esc(v) {
  return String(v || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function xmlEsc(v) {
  return esc(String(v || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''));
}

function safeHref(url) {
  try {
    const u = new URL(String(url || '').trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '#';
    return esc(u.toString());
  } catch {
    return '#';
  }
}

function fmtStars(n) {
  if (!Number.isInteger(n) || n < 0) return '';
  if (n >= 1000) return `★${(n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '')}k`;
  return `★${n}`;
}

function isRemoteMcpEntry(e) {
  const url = String(e?.url || '').trim();
  if (/^https:\/\/github\.com\//i.test(url)) return false;
  if (/\/(mcp|sse)(\/|$)/i.test(url)) return true;
  return e?.category === 'remote-mcp' && Boolean(url);
}

function toRfc822(dateStr) {
  if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const d = new Date(`${dateStr}T00:00:00Z`);
    if (!Number.isNaN(d.getTime())) return d.toUTCString();
  }
  return NOW_RFC822;
}

function write(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, 'utf8');
}

async function fetchJsonWithRetry(url, attempts = 3) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'buttercannfly-awesome-sync/2.0',
          'Cache-Control': 'no-cache',
        },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (i < attempts) {
        await new Promise((r) => setTimeout(r, 1500 * i));
      }
    }
  }
  throw lastErr;
}

const BASE_CSS = `
:root {
  --bg: #f8fafc;
  --surface: #ffffff;
  --text: #0f172a;
  --muted: #475569;
  --border: #e2e8f0;
  --accent: #2563eb;
  --accent-bg: #eff6ff;
  --chip: #f1f5f9;
  --green: #047857;
  --green-bg: rgba(16, 185, 129, 0.14);
  --amber: #b45309;
  --amber-bg: rgba(245, 158, 11, 0.12);
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0b1120;
    --surface: #111827;
    --text: #f1f5f9;
    --muted: #94a3b8;
    --border: #1e293b;
    --accent: #60a5fa;
    --accent-bg: #172554;
    --chip: #1e293b;
    --green: #34d399;
    --green-bg: rgba(16, 185, 129, 0.18);
    --amber: #fbbf24;
    --amber-bg: rgba(245, 158, 11, 0.16);
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.55;
  padding-bottom: 84px;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
main { max-width: 1140px; margin: 0 auto; padding: 32px 20px 48px; }
.nav { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 22px; font-size: 0.9rem; color: var(--muted); }
.nav-links { display: flex; flex-wrap: wrap; gap: 14px; }
header h1 { font-size: clamp(1.65rem, 3vw, 2.25rem); margin: 0 0 10px; letter-spacing: -0.02em; }
header p { color: var(--muted); margin: 0 0 18px; max-width: 820px; }
.btn-row { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 18px; }
.btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 13px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font-size: 0.86rem; font-weight: 500; cursor: pointer; }
.btn-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
.btn-star { border-color: #f59e0b; background: var(--amber-bg); color: var(--amber); font-weight: 600; }
.btn-star:hover { border-color: #d97706; }
.btn:hover { text-decoration: none; border-color: var(--accent); }
.mcp-banner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; margin: 16px 0 24px; }
.mcp-banner code { display: block; background: var(--chip); padding: 6px 10px; border-radius: 6px; margin-top: 6px; overflow-x: auto; max-width: 100%; }
.flagship-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; margin: 14px 0 26px; }
.flagship-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; }
.flagship-card h3 { margin: 0; font-size: 1rem; }
.flagship-card h3 a { color: var(--text); }
.flagship-card p { margin: 0; font-size: 0.83rem; color: var(--muted); flex: 1; }
.controls { display: flex; flex-wrap: wrap; gap: 10px; margin: 16px 0 10px; }
.controls input, .controls select {
  padding: 10px 12px; border-radius: 10px; border: 1px solid var(--border);
  background: var(--surface); color: var(--text); font-size: 0.92rem;
}
.controls input { flex: 1 1 280px; min-width: 220px; }
.pills { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 16px; }
.pill {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 5px 11px; border-radius: 999px; border: 1px solid var(--border);
  background: var(--surface); color: var(--muted); font-size: 0.8rem; cursor: pointer;
}
.pill.active, .pill:hover { background: var(--accent-bg); border-color: var(--accent); color: var(--accent); text-decoration: none; }
.grid-dir { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 14px; margin: 18px 0 32px; }
.dir-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 16px 18px; }
.dir-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dir-head h2 { margin: 0; font-size: 1.02rem; }
.dir-head h2 a { color: var(--text); }
.badge { font-size: 0.74rem; font-weight: 600; color: var(--accent); background: var(--accent-bg); padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
.badge-verified { font-size: 0.72rem; font-weight: 600; color: var(--green); background: var(--green-bg); padding: 2px 7px; border-radius: 999px; white-space: nowrap; }
.badge-remote { font-size: 0.72rem; font-weight: 600; color: #7c3aed; background: rgba(124, 58, 237, 0.12); padding: 2px 7px; border-radius: 999px; white-space: nowrap; }
@media (prefers-color-scheme: dark) {
  .badge-remote { color: #c4b5fd; background: rgba(124, 58, 237, 0.22); }
}
.badge-rising { font-size: 0.72rem; font-weight: 600; color: #c2410c; background: rgba(249, 115, 22, 0.14); padding: 2px 7px; border-radius: 999px; white-space: nowrap; }
@media (prefers-color-scheme: dark) {
  .badge-rising { color: #fdba74; background: rgba(249, 115, 22, 0.22); }
}
.dir-card p { color: var(--muted); font-size: 0.87rem; margin: 8px 0 12px; }
.dir-links { display: flex; flex-wrap: wrap; gap: 10px; font-size: 0.8rem; }
.entry-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 12px; }
.entry { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; display: flex; flex-direction: column; gap: 7px; }
.entry.verified { border-color: rgba(16, 185, 129, 0.55); box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.16); }
.entry:target { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-bg); }
.entry-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.entry h3 { margin: 0; font-size: 0.98rem; line-height: 1.3; }
.entry h3 a { color: var(--text); }
.entry p { margin: 0; color: var(--muted); font-size: 0.86rem; flex: 1; }
.meta { display: flex; flex-wrap: wrap; gap: 6px; font-size: 0.74rem; color: var(--muted); }
.chip { background: var(--chip); padding: 2px 7px; border-radius: 6px; }
.card-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
.mini-btn {
  padding: 4px 9px; border-radius: 6px; border: 1px solid var(--border);
  background: var(--bg); color: var(--text); font-size: 0.74rem; font-weight: 500; cursor: pointer;
}
.mini-btn:hover { border-color: var(--accent); color: var(--accent); }
.mini-btn.active { background: var(--accent-bg); border-color: var(--accent); color: var(--accent); }
.section-title { font-size: 1.24rem; margin: 30px 0 8px; letter-spacing: -0.01em; }
.count-line { font-size: 0.86rem; color: var(--muted); margin: 0 0 14px; }
.tools-box { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; margin: 28px 0; }
.tools-box h2 { margin: 0 0 8px; font-size: 1.1rem; }
code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.82rem; }
pre { background: var(--chip); padding: 12px; border-radius: 8px; overflow-x: auto; margin: 10px 0 0; }
.stack-bar {
  position: fixed; left: 50%; transform: translateX(-50%); bottom: 14px; z-index: 50;
  display: none; align-items: center; flex-wrap: wrap; gap: 8px; max-width: calc(100% - 24px);
  background: var(--surface); border: 1px solid var(--accent); border-radius: 999px;
  padding: 8px 14px; box-shadow: 0 10px 28px rgba(15, 23, 42, 0.18); font-size: 0.84rem;
}
.stack-bar.show { display: flex; }
footer { margin-top: 48px; padding-top: 18px; border-top: 1px solid var(--border); color: var(--muted); font-size: 0.84rem; }
`;

const SHARED_INTERACTION_JS = `
(function(){
  const STACK_KEY = 'awesome_my_stack_v1';
  const bar = document.getElementById('stackBar');
  const barCount = document.getElementById('stackCount');

  function loadStack(){
    try { return JSON.parse(localStorage.getItem(STACK_KEY) || '[]'); } catch { return []; }
  }
  function saveStack(list){
    try { localStorage.setItem(STACK_KEY, JSON.stringify(list)); } catch {}
  }
  function flashText(btn, label){
    const prev = btn.textContent;
    btn.textContent = label;
    setTimeout(() => { btn.textContent = prev; }, 1400);
  }
  async function copyText(text, btn, okLabel){
    try {
      await navigator.clipboard.writeText(text);
      if (btn) flashText(btn, okLabel || 'Copied!');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); if (btn) flashText(btn, okLabel || 'Copied!'); } catch {}
      document.body.removeChild(ta);
    }
  }
  function syncStackUI(){
    const list = loadStack();
    const slugs = new Set(list.map(x => x.slug));
    for (const btn of document.querySelectorAll('[data-stack-slug]')) {
      const inStack = slugs.has(btn.dataset.stackSlug);
      btn.classList.toggle('active', inStack);
      btn.textContent = inStack ? '✓ Stacked' : '+ Stack';
    }
    if (bar && barCount) {
      barCount.textContent = list.length + ' saved';
      bar.classList.toggle('show', list.length > 0);
    }
  }

  document.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      copyText(copyBtn.dataset.copy, copyBtn, '✓ Copied');
      return;
    }
    const mcpBtn = e.target.closest('[data-mcp-slug]');
    if (mcpBtn) {
      const slug = mcpBtn.dataset.mcpSlug;
      const url = mcpBtn.dataset.mcpUrl;
      const isRemote = mcpBtn.dataset.mcpRemote === '1';
      const snippet = isRemote
        ? 'claude mcp add --transport http ' + slug + ' ' + url
        : JSON.stringify({ mcpServers: { [slug]: { url } } }, null, 2);
      copyText(snippet, mcpBtn, isRemote ? '✓ Copied CLI' : '✓ Copied Config');
      return;
    }
    const stackBtn = e.target.closest('[data-stack-slug]');
    if (stackBtn) {
      const slug = stackBtn.dataset.stackSlug;
      const list = loadStack();
      const idx = list.findIndex(x => x.slug === slug);
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.push({
          slug,
          name: stackBtn.dataset.stackName || slug,
          url: stackBtn.dataset.stackUrl || '',
          dir: stackBtn.dataset.stackDir || '',
        });
      }
      saveStack(list);
      syncStackUI();
      return;
    }
    if (e.target.closest('#copyStackMd')) {
      const list = loadStack();
      const md = '## My Open-Source Stack\\n\\n' + list.map(x => '- [' + x.name + '](' + x.url + ') (' + x.dir + ')').join('\\n') + '\\n\\n_Curated via https://buttercannfly.github.io/awesome/_';
      copyText(md, e.target.closest('#copyStackMd'), '✓ Copied MD');
      return;
    }
    if (e.target.closest('#copyStackLink')) {
      const list = loadStack();
      const shareUrl = 'https://buttercannfly.github.io/awesome/?stack=' + encodeURIComponent(list.map(x => x.slug).join(','));
      copyText(shareUrl, e.target.closest('#copyStackLink'), '✓ Copied Link');
      return;
    }
    if (e.target.closest('#clearStack')) {
      saveStack([]);
      syncStackUI();
    }
  });

  syncStackUI();
  window.__awesomeSyncStackUI = syncStackUI;
})();
`;

function stackBarHtml() {
  return `<div id="stackBar" class="stack-bar" role="region" aria-label="My Stack">
  <strong>My Stack:</strong> <span id="stackCount">0 saved</span>
  <button id="copyStackLink" class="mini-btn" type="button">Share Link</button>
  <button id="copyStackMd" class="mini-btn" type="button">Copy Markdown</button>
  <button id="clearStack" class="mini-btn" type="button">Clear</button>
</div>`;
}

function buildRssXml({ title, link, description, feedUrl, items }) {
  const itemXml = items
    .map((e) => {
      const entryLink = `https://${OWNER}.github.io/awesome/${e.short_slug}/#${encodeURIComponent(e.slug)}`;
      const cat = xmlEsc(e.directory_title || e.directory);
      const starTxt = fmtStars(e.stars);
      const descParts = [e.description];
      if (starTxt) descParts.push(`(${starTxt})`);
      if (e.language) descParts.push(`[${e.language}]`);
      descParts.push(`Source: ${e.url}`);
      return `  <item>
    <title>${xmlEsc(e.name)}</title>
    <link>${xmlEsc(e.url)}</link>
    <guid isPermaLink="false">${xmlEsc(`${e.directory}:${e.slug}`)}</guid>
    <pubDate>${xmlEsc(toRfc822(e.added_at || e.pushed_at))}</pubDate>
    <category>${cat}</category>
    <description>${xmlEsc(descParts.join(' '))}</description>
    <comments>${xmlEsc(entryLink)}</comments>
  </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${xmlEsc(title)}</title>
  <link>${xmlEsc(link)}</link>
  <description>${xmlEsc(description)}</description>
  <language>en-us</language>
  <lastBuildDate>${xmlEsc(NOW_RFC822)}</lastBuildDate>
  <atom:link href="${xmlEsc(feedUrl)}" rel="self" type="application/rss+xml" />
${itemXml}
</channel>
</rss>
`;
}

function renderEntryCard(e, { catLabel = '', detailsHref = '', showDir = false, extraChip = '' } = {}) {
  const starTxt = fmtStars(e.stars);
  const remote = isRemoteMcpEntry(e);
  const rising = Number.isInteger(e.stars_delta_7d) && e.stars_delta_7d > 0;
  const chips = [
    e.verified_badge ? `<span class="badge-verified">✨ Verified</span>` : '',
    remote ? `<span class="badge-remote">🌐 Remote MCP</span>` : '',
    rising ? `<span class="badge-rising">+${e.stars_delta_7d} ★/7d</span>` : '',
    extraChip ? `<span class="chip">${esc(extraChip)}</span>` : '',
    showDir ? `<span class="chip">${esc(e.directory_title)}</span>` : '',
    catLabel ? `<span class="chip">${esc(catLabel)}</span>` : '',
    e.language ? `<span class="chip">${esc(e.language)}</span>` : '',
    e.license ? `<span class="chip">${esc(e.license)}</span>` : '',
    ...(e.tags || []).slice(0, 2).map((t) => `<span class="chip">#${esc(t)}</span>`),
  ].filter(Boolean);

  const actions = [];
  if (remote) {
    actions.push(
      `<button class="mini-btn" type="button" data-mcp-slug="${esc(e.slug)}" data-mcp-url="${esc(e.url)}" data-mcp-remote="1">Copy MCP CLI</button>`
    );
  }
  actions.push(
    `<button class="mini-btn" type="button" data-stack-slug="${esc(e.slug)}" data-stack-name="${esc(e.name)}" data-stack-url="${esc(e.url)}" data-stack-dir="${esc(e.directory_title)}">+ Stack</button>`
  );
  if (detailsHref) {
    actions.push(`<a class="mini-btn" href="${esc(detailsHref)}">Details</a>`);
  }

  return `<article class="entry${e.verified_badge ? ' verified' : ''}" id="${esc(e.slug)}" data-dir="${esc(e.directory)}" data-cat="${esc(e.category)}" data-remote="${remote ? 1 : 0}" data-oss="${e.github ? 1 : 0}" data-rising="${rising ? e.stars_delta_7d : 0}" data-stars="${Number.isInteger(e.stars) ? e.stars : -1}" data-verified="${e.verified_badge ? 1 : 0}" data-added="${esc(e.added_at || '')}" data-pushed="${esc(e.pushed_at || '')}" data-name="${esc(e.name.toLowerCase())}" data-search="${esc((e.name + ' ' + e.description + ' ' + (e.tags || []).join(' ') + ' ' + (e.language || '') + ' ' + e.category).toLowerCase())}">
      <div class="entry-top">
        <h3><a href="${safeHref(e.url)}" rel="noopener">${esc(e.name)}</a></h3>
        ${starTxt ? `<span class="badge">${esc(starTxt)}</span>` : ''}
      </div>
      <p>${esc(e.description)}</p>
      <div class="meta">${chips.join('')}</div>
      <div class="card-actions">${actions.join('')}</div>
    </article>`;
}

const FILTER_SCRIPT_LIST = `
(function(){
  const qEl = document.getElementById('q');
  const sortEl = document.getElementById('sortBy');
  const quickEl = document.getElementById('quickFilters');
  const dirEl = document.getElementById('dirSelect');
  const listEl = document.getElementById('list');
  const statusEl = document.getElementById('status');
  if (!listEl) return;
  const items = Array.from(listEl.children);
  const weekCutoff = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  let activeQuick = 'all';

  function update(){
    const q = qEl ? qEl.value.trim().toLowerCase() : '';
    const tokens = q ? q.split(/\\s+/).filter(Boolean) : [];
    const sort = sortEl ? sortEl.value : 'stars';
    const dirVal = dirEl ? dirEl.value : '';
    let shown = 0;

    const sorted = items.slice().sort((a,b) => {
      if (sort === 'added') {
        const ad = String(b.dataset.added||'').localeCompare(String(a.dataset.added||''));
        if (ad !== 0) return ad;
        return Number(b.dataset.stars||-1) - Number(a.dataset.stars||-1);
      }
      if (sort === 'rising') {
        const rd = Number(b.dataset.rising||0) - Number(a.dataset.rising||0);
        if (rd !== 0) return rd;
        return String(b.dataset.pushed||'').localeCompare(String(a.dataset.pushed||''));
      }
      if (sort === 'pushed') return String(b.dataset.pushed||'').localeCompare(String(a.dataset.pushed||''));
      if (sort === 'name') return String(a.dataset.name||'').localeCompare(String(b.dataset.name||''));
      const bv = Number(b.dataset.verified||0);
      const av = Number(a.dataset.verified||0);
      if (bv !== av) return bv - av;
      return Number(b.dataset.stars||-1) - Number(a.dataset.stars||-1);
    });

    for (const el of sorted) {
      const dirOk = !dirVal || el.dataset.dir === dirVal;
      let qkOk = true;
      if (activeQuick === 'remote') qkOk = el.dataset.remote === '1';
      else if (activeQuick === 'oss') qkOk = el.dataset.oss === '1';
      else if (activeQuick === 'new') qkOk = (el.dataset.added || '') >= weekCutoff;
      else if (activeQuick === 'rising') qkOk = Number(el.dataset.rising || 0) > 0;
      const hay = el.dataset.search || '';
      const qOk = tokens.every(t => hay.includes(t));
      const vis = dirOk && qkOk && qOk;
      el.style.display = vis ? '' : 'none';
      if (vis) shown++;
      listEl.appendChild(el);
    }
    if (statusEl) statusEl.textContent = 'Showing ' + shown + ' of ' + items.length + ' live-verified entries.';
  }

  if (qEl) qEl.addEventListener('input', update);
  if (sortEl) sortEl.addEventListener('change', update);
  if (dirEl) dirEl.addEventListener('change', update);
  if (quickEl) {
    quickEl.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-quick]');
      if (!btn) return;
      activeQuick = btn.dataset.quick || 'all';
      for (const b of quickEl.querySelectorAll('button[data-quick]')) b.classList.toggle('active', b === btn);
      update();
    });
  }
  const initQ = new URLSearchParams(location.search).get('q');
  if (initQ && qEl) { qEl.value = initQ; update(); }
})();
`;

async function main() {
  const directories = [];
  const allEntries = [];
  let remoteMcpUrl = DEFAULT_REMOTE_MCP_URL;

  for (const repo of REPOS) {
    const rawBase = `https://raw.githubusercontent.com/${OWNER}/${repo}/main`;
    const [repoCfg, idx] = await Promise.all([
      fetchJsonWithRetry(`${rawBase}/repo.config.json`),
      fetchJsonWithRetry(`${rawBase}/index.json`),
    ]);

    if (!idx || !Array.isArray(idx.entries) || idx.entries.length < MIN_ENTRIES_PER_REPO) {
      throw new Error(
        `Safety guard tripped for ${repo}: expected >= ${MIN_ENTRIES_PER_REPO} entries, got ${idx?.entries?.length ?? 0}`
      );
    }
    if (!repoCfg || !Array.isArray(repoCfg.categories) || !repoCfg.title) {
      throw new Error(`Invalid repo.config.json fetched for ${repo}`);
    }

    if (repoCfg.remote_mcp_url) remoteMcpUrl = repoCfg.remote_mcp_url;
    const shortSlug = repo.replace(/^awesome-/, '');
    const fullName = `${OWNER}/${repo}`;
    const webUrl = `https://${OWNER}.github.io/awesome/${shortSlug}/`;
    const feedUrl = `${webUrl}feed.xml`;
    const githubUrl = `https://github.com/${fullName}`;
    const activeCount = idx.entries.filter((e) => e.health_status !== 'stale').length;

    directories.push({
      repo,
      short_slug: shortSlug,
      full_name: fullName,
      title: repoCfg.title,
      emoji: repoCfg.emoji || '📦',
      flagship: Boolean(repoCfg.flagship ?? FLAGSHIP_REPOS.includes(repo)),
      short_focus: repoCfg.short_focus,
      tagline: repoCfg.consumer_tagline || repoCfg.tagline,
      consumer_tagline: repoCfg.consumer_tagline || repoCfg.tagline,
      starter_picks: Array.isArray(repoCfg.starter_picks) ? repoCfg.starter_picks : [],
      max_inactive_days: repoCfg.max_inactive_days ?? null,
      require_mcp_signal: Boolean(repoCfg.require_mcp_signal),
      entry_count: activeCount,
      github_url: githubUrl,
      web_url: webUrl,
      feed_url: feedUrl,
      index_url: `${rawBase}/index.json`,
      llms_url: `${rawBase}/llms.txt`,
      categories: repoCfg.categories,
    });

    for (const e of idx.entries) {
      if (e.health_status === 'stale') continue;
      allEntries.push({
        directory: repo,
        short_slug: shortSlug,
        directory_title: repoCfg.title,
        slug: e.slug,
        name: e.name,
        url: e.url,
        description: e.description,
        category: e.category,
        tags: Array.isArray(e.tags) ? e.tags : [],
        github: e.github || null,
        license: e.license || null,
        stars: Number.isInteger(e.stars) ? e.stars : null,
        stars_delta_7d: Number.isInteger(e.stars_delta_7d) ? e.stars_delta_7d : 0,
        language: e.language || null,
        pushed_at: e.pushed_at || null,
        added_at: e.added_at || null,
        checked_at: e.checked_at || null,
        submitted_by: e.submitted_by || null,
        verified_badge: Boolean(e.verified_badge),
      });
    }
  }

  allEntries.sort((a, b) => {
    const av = a.verified_badge ? 1 : 0;
    const bv = b.verified_badge ? 1 : 0;
    if (bv !== av) return bv - av;
    const sa = Number.isInteger(a.stars) ? a.stars : -1;
    const sb = Number.isInteger(b.stars) ? b.stars : -1;
    if (sb !== sa) return sb - sa;
    return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
  });

  const catalogPath = path.join(PAGES_DIR, 'awesome', 'data', 'catalog.json');
  const hubPath = path.join(PAGES_DIR, 'awesome', 'index.html');
  const semanticNew = JSON.stringify({ v: SITE_SCHEMA_VERSION, directories, entries: allEntries });

  if (!FORCE_REBUILD && fs.existsSync(catalogPath) && fs.existsSync(hubPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
      const semanticOld = JSON.stringify({
        v: existing.site_schema_version || 1,
        directories: existing.directories || [],
        entries: existing.entries || [],
      });
      if (semanticNew === semanticOld) {
        console.log('No catalog changes detected; skipping rewrite.');
        setOutput('changed', 'false');
        setOutput('total_entries', String(allEntries.length));
        return;
      }
    } catch {
      // Rebuild if existing catalog.json cannot be parsed
    }
  }

  const catalog = {
    protocol: 'ai-awesome/v1.2',
    site_schema_version: SITE_SCHEMA_VERSION,
    hub_url: `https://${OWNER}.github.io/awesome/`,
    rss_feed_url: `https://${OWNER}.github.io/awesome/feed.xml`,
    remote_mcp_url: remoteMcpUrl,
    mcp_server: `https://github.com/${OWNER}/awesome-directory-mcp`,
    submitter_skill: `https://github.com/${OWNER}/awesome-submitter-skill`,
    updated_at: TODAY,
    directory_count: directories.length,
    total_entries: allEntries.length,
    directories,
    entries: allEntries,
  };
  write(catalogPath, JSON.stringify(catalog, null, 2) + '\n');

  const recentCommunity = allEntries
    .filter((e) => e.submitted_by && String(e.submitted_by).toLowerCase() !== OWNER.toLowerCase())
    .sort((a, b) => {
      const ad = String(b.added_at || '').localeCompare(String(a.added_at || ''));
      if (ad !== 0) return ad;
      return (Number.isInteger(b.stars) ? b.stars : -1) - (Number.isInteger(a.stars) ? a.stars : -1);
    });

  const risingSorted = allEntries.slice().sort((a, b) => {
    const bd = b.stars_delta_7d || 0;
    const ad = a.stars_delta_7d || 0;
    if (bd !== ad) return bd - ad;
    const pd = String(b.pushed_at || '').localeCompare(String(a.pushed_at || ''));
    if (pd !== 0) return pd;
    return (b.stars || 0) - (a.stars || 0);
  });

  // 1. Master awesome/llms.txt + master RSS feed.xml
  const masterLlms = `# Live-Verified Open-Source Awesome Directories (${OWNER})

> ${catalog.total_entries} live-verified, dead-link-free open-source entries across ${catalog.directory_count} GitHub awesome directories with weekly star velocity, RSS feeds, copy-paste MCP configs, and a free zero-install Remote MCP endpoint.

## Unified Consumer & Agent Endpoints
- Searchable Web Hub: https://${OWNER}.github.io/awesome/
- Fresh Releases Radar: https://${OWNER}.github.io/awesome/new/
- Rising Projects Radar: https://${OWNER}.github.io/awesome/rising/
- RSS Feed (all directories): https://${OWNER}.github.io/awesome/feed.xml
- Zero-Install Remote MCP Server (Streamable HTTP): ${remoteMcpUrl}
- Full JSON Catalog (${catalog.total_entries} entries): https://${OWNER}.github.io/awesome/data/catalog.json
- MCP Repo (Remote + stdio): https://github.com/${OWNER}/awesome-directory-mcp
- Sitemap: https://${OWNER}.github.io/sitemap.xml

## Directories
${directories
  .map(
    (d) =>
      `- [${d.title}](${d.web_url}) (${d.entry_count} entries) — GitHub: ${d.github_url} | RSS: ${d.feed_url} | Index: ${d.index_url}`
  )
  .join('\n')}
`;
  write(path.join(PAGES_DIR, 'awesome', 'llms.txt'), masterLlms);

  write(
    path.join(PAGES_DIR, 'awesome', 'feed.xml'),
    buildRssXml({
      title: 'Live-Verified Awesome Directories — Fresh Open-Source Releases',
      link: `https://${OWNER}.github.io/awesome/`,
      description: 'Daily live-verified open-source AI tools, MCP servers, Claude Code plugins, SEO tools & games across 11 CI-curated directories.',
      feedUrl: `https://${OWNER}.github.io/awesome/feed.xml`,
      items: (recentCommunity.length ? recentCommunity : allEntries).slice(0, 50),
    })
  );

  // 2. Hub page awesome/index.html
  const flagshipDirs = FLAGSHIP_REPOS.map((r) => directories.find((d) => d.repo === r)).filter(Boolean);
  const flagshipHtml = flagshipDirs
    .map(
      (d) => `<article class="flagship-card">
      <div class="dir-head">
        <h3><a href="./${d.short_slug}/">${esc(d.emoji)} ${esc(d.title)}</a></h3>
        <span class="badge">${d.entry_count}</span>
      </div>
      <p>${esc(d.consumer_tagline)}</p>
      <div class="card-actions">
        <a class="btn btn-star" href="${safeHref(d.github_url)}">⭐ Star</a>
        <a class="mini-btn" href="./${d.short_slug}/">Browse</a>
        <a class="mini-btn" href="./${d.short_slug}/feed.xml">RSS</a>
      </div>
    </article>`
    )
    .join('\n');

  const dirCardsHtml = directories
    .map(
      (d) => `<article class="dir-card">
      <div class="dir-head">
        <h2><a href="./${d.short_slug}/">${esc(d.emoji)} ${esc(d.title)}</a></h2>
        <span class="badge">${d.entry_count}</span>
      </div>
      <p>${esc(d.short_focus)}</p>
      <div class="dir-links">
        <a href="./${d.short_slug}/">Browse &amp; Search</a>
        <a href="./${d.short_slug}/feed.xml">RSS</a>
        <a href="${safeHref(d.github_url)}">⭐ Star</a>
        <a href="${safeHref(d.index_url)}">index.json</a>
      </div>
    </article>`
    )
    .join('\n');

  const featuredEntries = allEntries.filter((e) => e.verified_badge);
  const hubFeaturedHtml = featuredEntries.length
    ? `<h2 class="section-title">⭐ Featured &amp; Verified Partners</h2>
  <p class="count-line">Open-source maintainers displaying a verified green <code>Live-Verified</code> badge.</p>
  <section class="entry-list">${featuredEntries.map((e) => renderEntryCard(e, { showDir: true, detailsHref: `./${e.short_slug}/#${encodeURIComponent(e.slug)}` })).join('\n')}</section>`
    : '';

  const hubRecentHtml = recentCommunity.length
    ? `<h2 class="section-title">🆕 Fresh Live-Verified Additions <a style="font-size:0.86rem;font-weight:500" href="./new/">View all →</a></h2>
  <p class="count-line">Latest community releases checked for live HTTPS reachability and active repository health.</p>
  <section class="entry-list">${recentCommunity.slice(0, 9).map((e) => renderEntryCard(e, { showDir: true, extraChip: e.added_at || '', detailsHref: `./${e.short_slug}/#${encodeURIComponent(e.slug)}` })).join('\n')}</section>`
    : '';

  const hubTopEntries = allEntries.slice(0, 60);
  const allLangs = Array.from(new Set(allEntries.map((e) => e.language).filter(Boolean))).sort();
  const hubJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Live-Verified Awesome Directories',
      url: `https://${OWNER}.github.io/awesome/`,
      description: `${catalog.total_entries} live-verified open-source entries across ${catalog.directory_count} CI-curated directories.`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      numberOfItems: directories.length,
      itemListElement: directories.map((d, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: d.title,
        url: d.web_url,
      })),
    },
  ];
  const claudeConnectCmd = `claude mcp add --transport http awesome-directory ${remoteMcpUrl}`;

  const hubHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Awesome Open-Source Directories — ${catalog.total_entries} Live-Verified MCP, AI, Claude Code &amp; SEO Tools</title>
  <meta name="description" content="Search ${catalog.total_entries} live-verified, dead-link-free open-source projects across ${catalog.directory_count} directories with weekly star velocity, RSS feeds, copy-paste MCP configs, and a free Remote MCP server." />
  <link rel="canonical" href="https://${OWNER}.github.io/awesome/" />
  <link rel="alternate" type="application/rss+xml" title="Awesome Directories — Fresh Releases" href="https://${OWNER}.github.io/awesome/feed.xml" />
  <script type="application/ld+json">${JSON.stringify(hubJsonLd)}</script>
  <style>${BASE_CSS}</style>
</head>
<body>
<main>
  <nav class="nav">
    <div><strong>${OWNER}/awesome</strong> · dead-link-free open-source index</div>
    <div class="nav-links">
      <a href="./new/">🆕 New</a>
      <a href="./rising/">🔥 Rising</a>
      <a href="./feed.xml">📡 RSS</a>
      <a href="https://github.com/${OWNER}/awesome-directory-mcp">Remote MCP</a>
      <a href="./data/catalog.json">catalog.json</a>
      <a href="https://github.com/${OWNER}">GitHub</a>
    </div>
  </nav>
  <header>
    <h1>${catalog.total_entries} Live-Verified Open-Source AI, MCP &amp; Dev Tools</h1>
    <p>Weekly CI-checked for dead links, archived repos &amp; star velocity across ${catalog.directory_count} focused directories — with RSS feeds, one-click MCP configs, shareable stacks, and a zero-install Remote MCP endpoint.</p>
    <div class="btn-row">
      <a class="btn btn-star" href="https://github.com/${OWNER}/awesome-mcp-servers">⭐ Star Flagship MCP List</a>
      <a class="btn btn-primary" href="./new/">🆕 Fresh Releases</a>
      <a class="btn" href="./rising/">🔥 Rising Tools</a>
      <a class="btn" href="./feed.xml">📡 Subscribe RSS</a>
    </div>
  </header>

  <section class="mcp-banner">
    <div>
      <strong>🔌 Zero-Install Remote MCP Server (Free, Read-Only)</strong>
      <code>${esc(claudeConnectCmd)}</code>
    </div>
    <button class="btn" type="button" data-copy="${esc(claudeConnectCmd)}">Copy Command</button>
  </section>

  <h2 class="section-title">⭐ Flagship Repositories</h2>
  <p class="count-line">Bookmark these 3 core lists on GitHub for weekly live-verified updates (zero dead links, zero spam).</p>
  <section class="flagship-grid">${flagshipHtml}</section>

  ${hubFeaturedHtml}
  ${hubRecentHtml}

  <h2 class="section-title">Instant Search Across All ${catalog.directory_count} Directories</h2>
  <div class="controls">
    <input id="q" type="search" placeholder="Search tools, MCP servers, SEO, skills, games..." />
    <select id="dirFilter">
      <option value="">All directories (${catalog.directory_count})</option>
      ${directories.map((d) => `<option value="${esc(d.repo)}">${esc(d.title)} (${d.entry_count})</option>`).join('')}
    </select>
    <select id="langFilter">
      <option value="">All languages</option>
      ${allLangs.slice(0, 35).map((l) => `<option value="${esc(l)}">${esc(l)}</option>`).join('')}
    </select>
    <select id="sortBy">
      <option value="stars">Sort: Stars</option>
      <option value="added">Sort: Recently added</option>
      <option value="rising">Sort: 7d Rising</option>
      <option value="pushed">Sort: Recently updated</option>
      <option value="name">Sort: Name</option>
    </select>
  </div>
  <p id="status" class="count-line">Showing top 60 of ${catalog.total_entries} verified entries (sorted by stars).</p>
  <section id="results" class="entry-list">${hubTopEntries.map((e) => renderEntryCard(e, { showDir: true, detailsHref: `./${e.short_slug}/#${encodeURIComponent(e.slug)}` })).join('\n')}</section>

  <h2 class="section-title">All ${catalog.directory_count} Curated Directories</h2>
  <section class="grid-dir">${dirCardsHtml}</section>

  <section class="tools-box">
    <h2>Connect Directly From Claude Code, Cursor or Codex</h2>
    <p>No local clone required — point any Streamable HTTP MCP client at <code>${esc(remoteMcpUrl)}</code> to call <code>search_tools</code>, <code>get_trending_and_new</code>, <code>recommend_stack</code>, and <code>get_install_snippet</code> across all ${catalog.total_entries} entries.</p>
    <pre>{"mcpServers":{"awesome-directory":{"url":"${esc(remoteMcpUrl)}"}}}</pre>
  </section>

  <footer>
    Maintained by <a href="https://github.com/${OWNER}">@${OWNER}</a> ·
    <a href="./new/">New</a> ·
    <a href="./rising/">Rising</a> ·
    <a href="./feed.xml">RSS</a> ·
    <a href="./data/catalog.json">catalog.json</a> ·
    <a href="./llms.txt">llms.txt</a> ·
    <a href="https://${OWNER}.github.io/sitemap.xml">sitemap.xml</a> ·
    Updated ${TODAY}
  </footer>
</main>
${stackBarHtml()}
<script>${SHARED_INTERACTION_JS}</script>
<script>
(function(){
  const qEl = document.getElementById('q');
  const dirEl = document.getElementById('dirFilter');
  const langEl = document.getElementById('langFilter');
  const sortEl = document.getElementById('sortBy');
  const statusEl = document.getElementById('status');
  const resultsEl = document.getElementById('results');
  let entries = null;

  function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function fmtStars(n){return Number.isInteger(n)&&n>=0?(n>=1000?'★'+(n/1000).toFixed(n>=100000?0:1).replace(/\\.0$/,'')+'k':'★'+n):'';}
  function isRemote(e){const u=String(e.url||''); return !/^https:\\/\\/github\\.com\\//i.test(u) && (/\\/(mcp|sse)(\\/|$)/i.test(u) || e.category==='remote-mcp');}

  async function ensureData(){
    if (entries) return entries;
    statusEl.textContent = 'Loading full catalog...';
    const r = await fetch('./data/catalog.json');
    const d = await r.json();
    entries = d.entries || [];
    return entries;
  }

  function render(stackFilterSet){
    if (!entries) return;
    const q = qEl.value.trim().toLowerCase();
    const tokens = q ? q.split(/\\s+/).filter(Boolean) : [];
    const dir = dirEl.value;
    const lang = langEl.value;
    const sort = sortEl.value;

    let list = entries.filter(e => {
      if (stackFilterSet && !stackFilterSet.has(e.slug)) return false;
      if (dir && e.directory !== dir) return false;
      if (lang && e.language !== lang) return false;
      if (tokens.length) {
        const hay = (e.name+' '+e.description+' '+(e.tags||[]).join(' ')+' '+e.category+' '+e.directory_title).toLowerCase();
        for (const t of tokens) if (!hay.includes(t)) return false;
      }
      return true;
    });

    list.sort((a,b) => {
      if (sort === 'added') {
        const ad = String(b.added_at||'').localeCompare(String(a.added_at||''));
        if (ad !== 0) return ad;
        return (Number.isInteger(b.stars)?b.stars:-1) - (Number.isInteger(a.stars)?a.stars:-1);
      }
      if (sort === 'rising') {
        const rd = (b.stars_delta_7d||0) - (a.stars_delta_7d||0);
        if (rd !== 0) return rd;
        return String(b.pushed_at||'').localeCompare(String(a.pushed_at||''));
      }
      if (sort === 'pushed') return String(b.pushed_at||'').localeCompare(String(a.pushed_at||''));
      if (sort === 'name') return a.name.localeCompare(b.name,'en',{sensitivity:'base'});
      const bv = b.verified_badge ? 1 : 0;
      const av = a.verified_badge ? 1 : 0;
      if (bv !== av) return bv - av;
      return (Number.isInteger(b.stars)?b.stars:-1) - (Number.isInteger(a.stars)?a.stars:-1);
    });

    const shown = list.slice(0, 120);
    statusEl.textContent = (stackFilterSet ? 'Shared stack: ' : 'Showing ') + shown.length + ' of ' + list.length + ' matching entries.';
    resultsEl.innerHTML = shown.map(e => {
      const s = fmtStars(e.stars);
      const rm = isRemote(e);
      const chips = [
        e.verified_badge?'<span class="badge-verified">✨ Verified</span>':'',
        rm?'<span class="badge-remote">🌐 Remote MCP</span>':'',
        e.stars_delta_7d>0?'<span class="badge-rising">+'+e.stars_delta_7d+' ★/7d</span>':'',
        '<span class="chip">'+esc(e.directory_title)+'</span>',
        e.language?'<span class="chip">'+esc(e.language)+'</span>':'',
        e.license?'<span class="chip">'+esc(e.license)+'</span>':'',
      ].filter(Boolean).join('');
      const copyBtn = rm ? '<button class="mini-btn" type="button" data-mcp-slug="'+esc(e.slug)+'" data-mcp-url="'+esc(e.url)+'" data-mcp-remote="1">Copy MCP CLI</button>' : '';
      const stackBtn = '<button class="mini-btn" type="button" data-stack-slug="'+esc(e.slug)+'" data-stack-name="'+esc(e.name)+'" data-stack-url="'+esc(e.url)+'" data-stack-dir="'+esc(e.directory_title)+'">+ Stack</button>';
      return '<article class="entry'+(e.verified_badge?' verified':'')+'"><div class="entry-top"><h3><a href="'+esc(e.url)+'" rel="noopener">'+esc(e.name)+'</a></h3>'+(s?'<span class="badge">'+esc(s)+'</span>':'')+'</div><p>'+esc(e.description)+'</p><div class="meta">'+chips+'</div><div class="card-actions">'+copyBtn+stackBtn+'<a class="mini-btn" href="./'+esc(e.short_slug)+'/#'+encodeURIComponent(e.slug)+'">Details</a></div></article>';
    }).join('');
    if (window.__awesomeSyncStackUI) window.__awesomeSyncStackUI();
  }

  let loadedOnce = false;
  async function onInput(){
    if (!loadedOnce) { loadedOnce = true; await ensureData(); }
    render(null);
  }
  qEl.addEventListener('input', onInput);
  dirEl.addEventListener('change', onInput);
  langEl.addEventListener('change', onInput);
  sortEl.addEventListener('change', onInput);

  const stackParam = new URLSearchParams(location.search).get('stack');
  if (stackParam) {
    const set = new Set(stackParam.split(',').map(s => s.trim()).filter(Boolean));
    if (set.size > 0) { loadedOnce = true; ensureData().then(() => render(set)); }
  }
})();
</script>
</body>
</html>
`;
  write(hubPath, hubHtml);

  // 3. Discovery Radar Pages: /awesome/new/ and /awesome/rising/
  const radarPage = ({ slug, title, h1, desc, list, defaultSort }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}" />
  <link rel="canonical" href="https://${OWNER}.github.io/awesome/${slug}/" />
  <link rel="alternate" type="application/rss+xml" title="Awesome Directories — RSS" href="https://${OWNER}.github.io/awesome/feed.xml" />
  <style>${BASE_CSS}</style>
</head>
<body>
<main>
  <nav class="nav">
    <div><a href="../">← All ${catalog.directory_count} Directories</a> / <strong>${esc(slug)}</strong></div>
    <div class="nav-links">
      <a href="../new/">🆕 New</a>
      <a href="../rising/">🔥 Rising</a>
      <a href="../feed.xml">📡 RSS</a>
      <a href="https://github.com/${OWNER}/awesome-mcp-servers">⭐ Star</a>
    </div>
  </nav>
  <header>
    <h1>${esc(h1)}</h1>
    <p>${esc(desc)}</p>
  </header>
  <div class="controls">
    <input id="q" type="search" placeholder="Filter by keyword, tag, or language..." />
    <select id="dirSelect">
      <option value="">All directories</option>
      ${directories.map((d) => `<option value="${esc(d.repo)}">${esc(d.title)}</option>`).join('')}
    </select>
    <select id="sortBy">
      <option value="added"${defaultSort === 'added' ? ' selected' : ''}>Sort: Recently added</option>
      <option value="rising"${defaultSort === 'rising' ? ' selected' : ''}>Sort: 7d Rising</option>
      <option value="stars">Sort: Stars</option>
      <option value="pushed">Sort: Recently updated</option>
    </select>
  </div>
  <p id="status" class="count-line">Showing ${list.length} live-verified entries.</p>
  <section id="list" class="entry-list">${list.map((e) => renderEntryCard(e, { showDir: true, extraChip: e.added_at || '', detailsHref: `../${e.short_slug}/#${encodeURIComponent(e.slug)}` })).join('\n')}</section>
  <footer>
    Part of <a href="../">${OWNER}/awesome</a> · <a href="../feed.xml">RSS Feed</a> · Updated ${TODAY}
  </footer>
</main>
${stackBarHtml()}
<script>${SHARED_INTERACTION_JS}</script>
<script>${FILTER_SCRIPT_LIST}</script>
</body>
</html>
`;

  write(
    path.join(PAGES_DIR, 'awesome', 'new', 'index.html'),
    radarPage({
      slug: 'new',
      title: `Fresh Live-Verified Open-Source AI & MCP Releases (${TODAY})`,
      h1: '🆕 Fresh Live-Verified Releases',
      desc: 'Newest community-submitted open-source AI tools, remote MCP servers, Claude Code plugins, SEO tools & games checked by automated CI.',
      list: (recentCommunity.length ? recentCommunity : allEntries).slice(0, 120),
      defaultSort: 'added',
    })
  );
  write(
    path.join(PAGES_DIR, 'awesome', 'rising', 'index.html'),
    radarPage({
      slug: 'rising',
      title: `Rising & Most Active Open-Source AI & MCP Tools (${TODAY})`,
      h1: '🔥 Rising & Active Open-Source Tools',
      desc: 'Ranked by 7-day GitHub star velocity, recent push activity, and total stars across 11 CI-curated directories.',
      list: risingSorted.slice(0, 120),
      defaultSort: 'rising',
    })
  );

  // 4. 11 Directory Pages + 11 RSS Feeds + ~85 Static Category SEO Pages
  const categorySitemapUrls = [];
  for (const d of directories) {
    const dirEntries = allEntries.filter((e) => e.directory === d.repo);
    const catCounts = new Map(d.categories.map((c) => [c.id, 0]));
    for (const e of dirEntries) {
      catCounts.set(e.category, (catCounts.get(e.category) || 0) + 1);
    }
    const catTitleById = new Map(d.categories.map((c) => [c.id, c.title]));

    // Sub-RSS feed
    const dirRecent = dirEntries
      .slice()
      .sort((a, b) => String(b.added_at || b.pushed_at || '').localeCompare(String(a.added_at || a.pushed_at || '')))
      .slice(0, 30);
    write(
      path.join(PAGES_DIR, 'awesome', d.short_slug, 'feed.xml'),
      buildRssXml({
        title: `${d.title} — Live-Verified Feed`,
        link: d.web_url,
        description: d.consumer_tagline,
        feedUrl: d.feed_url,
        items: dirRecent,
      })
    );

    // Crawlable category links (SEO internal linking!)
    const nonEmptyCats = d.categories.filter((c) => (catCounts.get(c.id) || 0) > 0);
    const catLinksHtml = [
      `<a class="pill active" href="./">All (${dirEntries.length})</a>`,
      ...nonEmptyCats.map(
        (c) => `<a class="pill" href="./${esc(c.id)}/">${esc(c.title)} (${catCounts.get(c.id)})</a>`
      ),
    ].join('\n');

    const bySlug = new Map(dirEntries.map((e) => [e.slug, e]));
    const picksHtml = (d.starter_picks || [])
      .map((p) => {
        const entry = bySlug.get(p.slug);
        return entry ? renderEntryCard(entry, { extraChip: p.why.slice(0, 48) }) : '';
      })
      .filter(Boolean)
      .join('\n');

    const dirFeatured = dirEntries.filter((e) => e.verified_badge);
    const dirFeaturedHtml = dirFeatured.length
      ? `<h2 class="section-title">⭐ Featured &amp; Verified</h2>
  <section class="entry-list">${dirFeatured.map((e) => renderEntryCard(e, { catLabel: catTitleById.get(e.category) || e.category })).join('\n')}</section>`
      : '';

    const maintenanceLabel =
      typeof d.max_inactive_days === 'number' && d.max_inactive_days > 0
        ? `Active ≤${d.max_inactive_days}d`
        : 'Evergreen allowed';

    const pageJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${d.title} (${d.entry_count} Verified Entries)`,
      url: d.web_url,
      description: d.consumer_tagline,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: dirEntries.length,
        itemListElement: dirEntries.slice(0, 50).map((e, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: e.name,
          url: e.url,
        })),
      },
    };

    const subHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(d.title)} — ${d.entry_count} Live-Verified Open-Source Projects</title>
  <meta name="description" content="${esc(d.consumer_tagline)}" />
  <link rel="canonical" href="${esc(d.web_url)}" />
  <link rel="alternate" type="application/rss+xml" title="${esc(d.title)} RSS" href="${esc(d.feed_url)}" />
  <script type="application/ld+json">${JSON.stringify(pageJsonLd)}</script>
  <style>${BASE_CSS}</style>
</head>
<body>
<main>
  <nav class="nav">
    <div><a href="../">← All ${catalog.directory_count} Directories</a> / <strong>${esc(d.repo)}</strong></div>
    <div class="nav-links">
      <a href="${safeHref(d.github_url)}">⭐ Star</a>
      <a href="./feed.xml">📡 RSS</a>
      <a href="${safeHref(d.index_url)}">index.json</a>
      <a href="${safeHref(d.llms_url)}">llms.txt</a>
      <a href="https://github.com/${esc(d.full_name)}/issues/new?template=submit.yml">Submit Entry</a>
    </div>
  </nav>
  <header>
    <h1>${esc(d.emoji)} ${esc(d.title)}</h1>
    <p>${esc(d.consumer_tagline)}</p>
    <div class="btn-row">
      <a class="btn btn-star" href="${safeHref(d.github_url)}">⭐ Star on GitHub</a>
      <a class="btn btn-primary" href="./feed.xml">📡 Subscribe RSS</a>
      <a class="btn" href="${safeHref(d.index_url)}">Machine index.json</a>
      <span class="btn">${esc(maintenanceLabel)}</span>
      ${d.require_mcp_signal ? '<span class="btn">MCP Signal Verified</span>' : ''}
    </div>
  </header>

  ${picksHtml ? `<h2 class="section-title">🎯 Essential Starter Picks</h2><section class="entry-list">${picksHtml}</section>` : ''}
  ${dirFeaturedHtml}

  <h2 class="section-title">Browse by Category</h2>
  <div class="pills">${catLinksHtml}</div>

  <div class="controls">
    <input id="q" type="search" placeholder="Filter ${esc(d.title)} by name, keyword, language, or tag..." />
    <select id="sortBy">
      <option value="stars">Sort: Stars</option>
      <option value="added">Sort: Recently added</option>
      <option value="rising">Sort: 7d Rising</option>
      <option value="pushed">Sort: Recently updated</option>
      <option value="name">Sort: Name</option>
    </select>
  </div>
  <div id="quickFilters" class="pills">
    <button class="pill active" type="button" data-quick="all">All</button>
    <button class="pill" type="button" data-quick="remote">🌐 Remote / Hosted</button>
    <button class="pill" type="button" data-quick="oss">💻 Open Source</button>
    <button class="pill" type="button" data-quick="new">🆕 Added ≤7d</button>
    <button class="pill" type="button" data-quick="rising">🔥 Rising</button>
  </div>
  <p id="status" class="count-line">${dirEntries.length} live-verified entries.</p>
  <section id="list" class="entry-list">${dirEntries.map((e) => renderEntryCard(e, { catLabel: catTitleById.get(e.category) || e.category })).join('\n')}</section>

  <footer>
    Part of <a href="../">${OWNER}/awesome</a> ·
    <a href="./feed.xml">RSS</a> ·
    <a href="https://github.com/${OWNER}/awesome-directory-mcp">Remote MCP</a> ·
    Updated ${TODAY}
  </footer>
</main>
${stackBarHtml()}
<script>${SHARED_INTERACTION_JS}</script>
<script>${FILTER_SCRIPT_LIST}</script>
</body>
</html>
`;
    write(path.join(PAGES_DIR, 'awesome', d.short_slug, 'index.html'), subHtml);

    // Static Category SEO Pages (/awesome/<short_slug>/<category_id>/index.html)
    for (const c of nonEmptyCats) {
      const catEntries = dirEntries.filter((e) => e.category === c.id);
      const catUrl = `${d.web_url}${c.id}/`;
      categorySitemapUrls.push(catUrl);

      const siblingPills = [
        `<a class="pill" href="../">All (${dirEntries.length})</a>`,
        ...nonEmptyCats.map(
          (sc) =>
            `<a class="pill${sc.id === c.id ? ' active' : ''}" href="../${esc(sc.id)}/">${esc(sc.title)} (${catCounts.get(sc.id)})</a>`
        ),
      ].join('\n');

      const catJsonLd = [
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Awesome Directories', item: `https://${OWNER}.github.io/awesome/` },
            { '@type': 'ListItem', position: 2, name: d.title, item: d.web_url },
            { '@type': 'ListItem', position: 3, name: c.title, item: catUrl },
          ],
        },
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: `Best ${c.title} — ${d.title}`,
          url: catUrl,
          description: `${catEntries.length} live-verified open-source projects in ${c.title} (${d.title}).`,
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: catEntries.length,
            itemListElement: catEntries.slice(0, 50).map((e, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: e.name,
              url: e.url,
            })),
          },
        },
      ];

      const catHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Best ${esc(c.title)} (${catEntries.length} Verified) — ${esc(d.title)}</title>
  <meta name="description" content="Explore ${catEntries.length} live-verified open-source tools in ${esc(c.title)} from ${esc(d.title)}. Checked weekly for dead links and GitHub activity." />
  <link rel="canonical" href="${esc(catUrl)}" />
  <link rel="alternate" type="application/rss+xml" title="${esc(d.title)} RSS" href="${esc(d.feed_url)}" />
  <script type="application/ld+json">${JSON.stringify(catJsonLd)}</script>
  <style>${BASE_CSS}</style>
</head>
<body>
<main>
  <nav class="nav">
    <div><a href="../../">All Directories</a> / <a href="../">${esc(d.title)}</a> / <strong>${esc(c.title)}</strong></div>
    <div class="nav-links">
      <a href="${safeHref(d.github_url)}">⭐ Star ${esc(d.repo)}</a>
      <a href="../feed.xml">📡 RSS</a>
      <a href="https://github.com/${esc(d.full_name)}/issues/new?template=submit.yml">Submit Entry</a>
    </div>
  </nav>
  <header>
    <h1>${esc(d.emoji)} ${esc(c.title)}</h1>
    <p>${catEntries.length} live-verified open-source tools in <strong>${esc(d.title)}</strong> — sorted by stars, checked weekly for dead links &amp; maintenance activity.</p>
    <div class="btn-row">
      <a class="btn btn-star" href="${safeHref(d.github_url)}">⭐ Star ${esc(d.repo)}</a>
      <a class="btn" href="../">← Full ${esc(d.title)}</a>
      <a class="btn" href="../feed.xml">📡 RSS Feed</a>
    </div>
  </header>

  <div class="pills">${siblingPills}</div>
  <div class="controls">
    <input id="q" type="search" placeholder="Filter ${esc(c.title)}..." />
    <select id="sortBy">
      <option value="stars">Sort: Stars</option>
      <option value="added">Sort: Recently added</option>
      <option value="rising">Sort: 7d Rising</option>
      <option value="pushed">Sort: Recently updated</option>
      <option value="name">Sort: Name</option>
    </select>
  </div>
  <div id="quickFilters" class="pills">
    <button class="pill active" type="button" data-quick="all">All</button>
    <button class="pill" type="button" data-quick="remote">🌐 Remote / Hosted</button>
    <button class="pill" type="button" data-quick="oss">💻 Open Source</button>
    <button class="pill" type="button" data-quick="new">🆕 Added ≤7d</button>
  </div>
  <p id="status" class="count-line">${catEntries.length} live-verified entries.</p>
  <section id="list" class="entry-list">${catEntries.map((e) => renderEntryCard(e, {})).join('\n')}</section>

  <footer>
    Part of <a href="../../">${OWNER}/awesome</a> · <a href="../">${esc(d.title)}</a> · Updated ${TODAY}
  </footer>
</main>
${stackBarHtml()}
<script>${SHARED_INTERACTION_JS}</script>
<script>${FILTER_SCRIPT_LIST}</script>
</body>
</html>
`;
      write(path.join(PAGES_DIR, 'awesome', d.short_slug, c.id, 'index.html'), catHtml);
    }
  }

  // 5. Expanded sitemap.xml (~105 URLs) + robots.txt
  const sitemapUrls = [
    `https://${OWNER}.github.io/`,
    `https://${OWNER}.github.io/awesome/`,
    `https://${OWNER}.github.io/awesome/new/`,
    `https://${OWNER}.github.io/awesome/rising/`,
    ...directories.map((d) => d.web_url),
    ...categorySitemapUrls,
  ];
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map((u) => `  <url>\n    <loc>${xmlEsc(u)}</loc>\n    <lastmod>${TODAY}</lastmod>\n  </url>`).join('\n')}
</urlset>
`;
  write(path.join(PAGES_DIR, 'sitemap.xml'), sitemapXml);
  write(
    path.join(PAGES_DIR, 'robots.txt'),
    `User-agent: *\nAllow: /\nSitemap: https://${OWNER}.github.io/sitemap.xml\n`
  );

  setOutput('changed', 'true');
  setOutput('total_entries', String(allEntries.length));
  console.log(
    `Synced v${SITE_SCHEMA_VERSION}: catalog.json, 12 RSS feeds, hub + new + rising + ${directories.length} dir pages + ${categorySitemapUrls.length} category pages (${allEntries.length} total entries, ${sitemapUrls.length} sitemap URLs)`
  );
}

main().catch((err) => {
  console.error('sync-awesome failed:', err);
  process.exit(1);
});
