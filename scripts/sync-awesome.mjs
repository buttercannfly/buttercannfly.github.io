import fs from 'node:fs';
import path from 'node:path';

const OWNER = 'buttercannfly';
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
          'User-Agent': 'buttercannfly-awesome-sync/1.0',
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
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.55;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
main { max-width: 1120px; margin: 0 auto; padding: 36px 20px 64px; }
.nav { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 24px; font-size: 0.9rem; color: var(--muted); }
.nav-links { display: flex; flex-wrap: wrap; gap: 14px; }
header h1 { font-size: clamp(1.65rem, 3vw, 2.2rem); margin: 0 0 10px; letter-spacing: -0.02em; }
header p { color: var(--muted); margin: 0 0 20px; max-width: 780px; }
.btn-row { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 26px; }
.btn { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 8px; border: 1px solid var(--border); background: var(--surface); color: var(--text); font-size: 0.88rem; font-weight: 500; }
.btn-primary { background: var(--accent); border-color: var(--accent); color: #fff; }
.btn-star { border-color: #f59e0b; background: rgba(245, 158, 11, 0.1); color: #b45309; font-weight: 600; }
@media (prefers-color-scheme: dark) {
  .btn-star { color: #fbbf24; background: rgba(245, 158, 11, 0.14); }
}
.btn-star:hover { background: rgba(245, 158, 11, 0.18); border-color: #d97706; }
.btn:hover { text-decoration: none; border-color: var(--accent); }
.controls { display: flex; flex-wrap: wrap; gap: 10px; margin: 18px 0 14px; }
.controls input, .controls select {
  padding: 10px 12px; border-radius: 10px; border: 1px solid var(--border);
  background: var(--surface); color: var(--text); font-size: 0.92rem;
}
.controls input { flex: 1 1 280px; min-width: 220px; }
.pills { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 22px; }
.pill {
  padding: 5px 11px; border-radius: 999px; border: 1px solid var(--border);
  background: var(--surface); color: var(--muted); font-size: 0.8rem; cursor: pointer;
}
.pill.active, .pill:hover { background: var(--accent-bg); border-color: var(--accent); color: var(--accent); }
.grid-dir { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 14px; margin: 20px 0 36px; }
.dir-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 16px 18px; }
.dir-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dir-head h2 { margin: 0; font-size: 1.02rem; }
.dir-head h2 a { color: var(--text); }
.badge { font-size: 0.74rem; font-weight: 600; color: var(--accent); background: var(--accent-bg); padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
.badge-verified { font-size: 0.72rem; font-weight: 600; color: #047857; background: rgba(16, 185, 129, 0.14); padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
@media (prefers-color-scheme: dark) {
  .badge-verified { color: #34d399; background: rgba(16, 185, 129, 0.18); }
}
.dir-card p { color: var(--muted); font-size: 0.87rem; margin: 8px 0 12px; }
.dir-links { display: flex; flex-wrap: wrap; gap: 10px; font-size: 0.8rem; }
.entry-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 12px; }
.entry { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; display: flex; flex-direction: column; gap: 6px; }
.entry.verified { border-color: rgba(16, 185, 129, 0.55); box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.16); }
.entry:target { border-color: var(--accent); box-shadow: 0 0 0 2px var(--accent-bg); }
.entry-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.entry h3 { margin: 0; font-size: 0.98rem; line-height: 1.3; }
.entry h3 a { color: var(--text); }
.entry p { margin: 0; color: var(--muted); font-size: 0.86rem; }
.meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; font-size: 0.74rem; color: var(--muted); }
.chip { background: var(--chip); padding: 2px 7px; border-radius: 6px; }
.section-title { font-size: 1.25rem; margin: 32px 0 10px; letter-spacing: -0.01em; }
.count-line { font-size: 0.86rem; color: var(--muted); margin: 0 0 14px; }
.tools-box { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; margin: 28px 0; }
.tools-box h2 { margin: 0 0 8px; font-size: 1.1rem; }
code, pre { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.82rem; }
pre { background: var(--chip); padding: 12px; border-radius: 8px; overflow-x: auto; margin: 10px 0 0; }
footer { margin-top: 48px; padding-top: 18px; border-top: 1px solid var(--border); color: var(--muted); font-size: 0.84rem; }
`;

async function main() {
  const directories = [];
  const allEntries = [];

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

    const shortSlug = repo.replace(/^awesome-/, '');
    const fullName = `${OWNER}/${repo}`;
    const webUrl = `https://${OWNER}.github.io/awesome/${shortSlug}/`;
    const githubUrl = `https://github.com/${fullName}`;

    directories.push({
      repo,
      short_slug: shortSlug,
      full_name: fullName,
      title: repoCfg.title,
      emoji: repoCfg.emoji || '📦',
      short_focus: repoCfg.short_focus,
      tagline: repoCfg.tagline,
      max_inactive_days: repoCfg.max_inactive_days ?? null,
      require_mcp_signal: Boolean(repoCfg.require_mcp_signal),
      entry_count: idx.entries.length,
      github_url: githubUrl,
      web_url: webUrl,
      index_url: `${rawBase}/index.json`,
      llms_url: `${rawBase}/llms.txt`,
      categories: repoCfg.categories,
    });

    for (const e of idx.entries) {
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
        language: e.language || null,
        pushed_at: e.pushed_at || null,
        added_at: e.added_at || null,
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
  const semanticNew = JSON.stringify({ directories, entries: allEntries });

  if (!FORCE_REBUILD && fs.existsSync(catalogPath) && fs.existsSync(hubPath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
      const semanticOld = JSON.stringify({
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
    hub_url: `https://${OWNER}.github.io/awesome/`,
    mcp_server: `https://github.com/${OWNER}/awesome-directory-mcp`,
    submitter_skill: `https://github.com/${OWNER}/awesome-submitter-skill`,
    updated_at: TODAY,
    directory_count: directories.length,
    total_entries: allEntries.length,
    directories,
    entries: allEntries,
  };

  write(catalogPath, JSON.stringify(catalog, null, 2) + '\n');

  // 1. Master awesome/llms.txt
  const masterLlms = `# CI-Curated Open-Source Awesome Directories (${OWNER})

> ${catalog.total_entries} live-verified open-source entries across ${catalog.directory_count} GitHub awesome directories with automated HTTP reachability, non-archived/non-fork repository health checks, weekly metadata refreshes, and machine-readable JSON indexes.

## Unified Endpoints
- Searchable Web Hub: https://${OWNER}.github.io/awesome/
- Full JSON Catalog (${catalog.total_entries} entries): https://${OWNER}.github.io/awesome/data/catalog.json
- MCP Server (search & pre-flight check): https://github.com/${OWNER}/awesome-directory-mcp
- Submitter Agent Skill (audit backlog before submitting): https://github.com/${OWNER}/awesome-submitter-skill
- Sitemap: https://${OWNER}.github.io/sitemap.xml

## Directories
${directories
  .map(
    (d) =>
      `- [${d.title}](${d.web_url}) (${d.entry_count} entries) — GitHub: ${d.github_url} | Index: ${d.index_url} | ${d.short_focus}`
  )
  .join('\n')}
`;
  write(path.join(PAGES_DIR, 'awesome', 'llms.txt'), masterLlms);

  // 2. Hub page awesome/index.html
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
        <a href="${safeHref(d.github_url)}">⭐ Star</a>
        <a href="${safeHref(d.github_url)}">GitHub</a>
        <a href="${safeHref(d.index_url)}">index.json</a>
      </div>
    </article>`
    )
    .join('\n');

  const renderHubCard = (e, extraChip = '') => {
    const starTxt = fmtStars(e.stars);
    const chips = [
      e.verified_badge ? '✨ Verified' : '',
      extraChip,
      e.directory_title,
      e.language,
      e.license,
      ...(e.tags || []).slice(0, 2).map((t) => `#${t}`),
    ]
      .filter(Boolean)
      .map((c) => `<span class="${c === '✨ Verified' ? 'badge-verified' : 'chip'}">${esc(c)}</span>`)
      .join('');
    const targetUrl = `./${e.short_slug}/#${encodeURIComponent(e.slug)}`;
    return `<article class="entry${e.verified_badge ? ' verified' : ''}">
      <div class="entry-top">
        <h3><a href="${safeHref(e.url)}" rel="noopener">${esc(e.name)}</a></h3>
        ${starTxt ? `<span class="badge">${esc(starTxt)}</span>` : ''}
      </div>
      <p>${esc(e.description)}</p>
      <div class="meta">${chips} <a class="chip" href="${esc(targetUrl)}">Details</a></div>
    </article>`;
  };

  const featuredEntries = allEntries.filter((e) => e.verified_badge);
  const hubFeaturedHtml = featuredEntries.length
    ? `<h2 class="section-title">⭐ Featured &amp; Verified Partners</h2>
  <p class="count-line">Open-source maintainers displaying a verified <code>Listed in</code> badge. Add our badge and comment <code>/verify-badge</code> on your merged Issue/PR to get featured here.</p>
  <section class="entry-list">${featuredEntries.map((e) => renderHubCard(e)).join('\n')}</section>`
    : '';

  const recentCommunity = allEntries
    .filter((e) => e.submitted_by && String(e.submitted_by).toLowerCase() !== OWNER.toLowerCase())
    .sort((a, b) => {
      const ad = String(b.added_at || '').localeCompare(String(a.added_at || ''));
      if (ad !== 0) return ad;
      return (Number.isInteger(b.stars) ? b.stars : -1) - (Number.isInteger(a.stars) ? a.stars : -1);
    })
    .slice(0, 12);
  const hubRecentHtml = recentCommunity.length
    ? `<h2 class="section-title">🆕 Recently Added</h2>
  <p class="count-line">Fresh community &amp; AI-agent submissions auto-verified by CI (live URL, active repo health, zero spam).</p>
  <section class="entry-list">${recentCommunity.map((e) => renderHubCard(e, e.added_at || '')).join('\n')}</section>`
    : '';

  const hubTopEntries = allEntries.slice(0, 60);
  const hubEntriesHtml = hubTopEntries.map((e) => renderHubCard(e)).join('\n');

  const allLangs = Array.from(new Set(allEntries.map((e) => e.language).filter(Boolean))).sort();
  const hubJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'CI-Curated Awesome Directories',
      url: `https://${OWNER}.github.io/awesome/`,
      description: `${catalog.total_entries} live-verified open-source entries across ${catalog.directory_count} GitHub awesome directories.`,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `Open-Source Awesome Directories by ${OWNER}`,
      numberOfItems: directories.length,
      itemListElement: directories.map((d, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: d.title,
        url: d.web_url,
      })),
    },
  ];

  const hubHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Awesome Open-Source Directories — Search ${catalog.total_entries} Verified AI, MCP, SEO &amp; Game Tools</title>
  <meta name="description" content="Search ${catalog.total_entries} live-verified open-source entries across ${catalog.directory_count} CI-curated awesome directories: MCP servers, SEO/GEO tools, Agent Skills, Claude Code, DevTools, Chrome extensions, and browser games." />
  <link rel="canonical" href="https://${OWNER}.github.io/awesome/" />
  <script type="application/ld+json">${JSON.stringify(hubJsonLd)}</script>
  <style>${BASE_CSS}</style>
</head>
<body>
<main>
  <nav class="nav">
    <div><strong>${OWNER}/awesome</strong> · <code>ai-awesome/v1.2</code></div>
    <div class="nav-links">
      <a href="https://github.com/${OWNER}/awesome-directory-mcp">MCP Server</a>
      <a href="https://github.com/${OWNER}/awesome-submitter-skill">Submitter Skill</a>
      <a href="./data/catalog.json">catalog.json</a>
      <a href="./llms.txt">llms.txt</a>
      <a href="https://github.com/${OWNER}">GitHub Profile</a>
    </div>
  </nav>
  <header>
    <h1>Search ${catalog.total_entries} Live-Verified Open-Source Projects</h1>
    <p>${catalog.directory_count} CI-curated GitHub awesome directories checked for live HTTPS reachability, non-archived/non-fork repository health, active maintenance windows, and weekly metadata refreshes — built for both humans and AI agents.</p>
    <div class="btn-row">
      <a class="btn btn-star" href="https://github.com/${OWNER}/awesome-mcp-servers">⭐ Star on GitHub</a>
      <a class="btn btn-primary" href="./mcp-servers/">Browse MCP Servers</a>
      <a class="btn" href="./seo-tools/">SEO &amp; GEO Tools</a>
      <a class="btn" href="./ai-skills/">Agent Skills</a>
      <a class="btn" href="./games/">Games</a>
      <a class="btn" href="https://github.com/${OWNER}/awesome-directory-mcp">Connect via MCP</a>
    </div>
  </header>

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
      <option value="pushed">Sort: Recently updated</option>
      <option value="name">Sort: Name</option>
    </select>
  </div>
  <p id="status" class="count-line">Showing top 60 of ${catalog.total_entries} verified entries (sorted by stars).</p>
  <section id="results" class="entry-list">${hubEntriesHtml}</section>

  <h2 class="section-title">All ${catalog.directory_count} CI-Curated Directories</h2>
  <section class="grid-dir">${dirCardsHtml}</section>

  <section class="tools-box">
    <h2>Use This Catalog Directly From AI Agents</h2>
    <p>Install <a href="https://github.com/${OWNER}/awesome-directory-mcp"><strong>awesome-directory-mcp</strong></a> to search all ${catalog.total_entries} entries and pre-flight check submissions from Claude Code, Codex, or Cursor. Use <a href="https://github.com/${OWNER}/awesome-submitter-skill"><strong>awesome-submitter-skill</strong></a> to audit real PR merge velocity across GitHub awesome lists before submitting.</p>
    <p><strong>Listed maintainer?</strong> Add our optional <code>Listed in</code> badge to your README or homepage and comment <code>/verify-badge</code> on your merged Issue/PR to get promoted to <strong>⭐ Featured &amp; Verified</strong> above.</p>
    <pre>git clone https://github.com/${OWNER}/awesome-directory-mcp.git &amp;&amp; cd awesome-directory-mcp &amp;&amp; npm install</pre>
  </section>

  <footer>
    Maintained by <a href="https://github.com/${OWNER}">@${OWNER}</a> ·
    <a href="./data/catalog.json">catalog.json</a> ·
    <a href="./llms.txt">llms.txt</a> ·
    <a href="https://${OWNER}.github.io/sitemap.xml">sitemap.xml</a> ·
    Updated ${TODAY}
  </footer>
</main>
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

  async function ensureData(){
    if (entries) return entries;
    statusEl.textContent = 'Loading full catalog...';
    const r = await fetch('./data/catalog.json');
    const d = await r.json();
    entries = d.entries || [];
    return entries;
  }

  function render(){
    if (!entries) return;
    const q = qEl.value.trim().toLowerCase();
    const tokens = q ? q.split(/\\s+/).filter(Boolean) : [];
    const dir = dirEl.value;
    const lang = langEl.value;
    const sort = sortEl.value;

    let list = entries.filter(e => {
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
      if (sort === 'pushed') return String(b.pushed_at||'').localeCompare(String(a.pushed_at||''));
      if (sort === 'name') return a.name.localeCompare(b.name,'en',{sensitivity:'base'});
      const bv = b.verified_badge ? 1 : 0;
      const av = a.verified_badge ? 1 : 0;
      if (bv !== av) return bv - av;
      return (Number.isInteger(b.stars)?b.stars:-1) - (Number.isInteger(a.stars)?a.stars:-1);
    });

    const shown = list.slice(0, 120);
    statusEl.textContent = 'Showing ' + shown.length + ' of ' + list.length + ' matching entries.';
    resultsEl.innerHTML = shown.map(e => {
      const s = fmtStars(e.stars);
      const chips = [e.verified_badge?'✨ Verified':'', e.directory_title, e.language, e.license, ...(e.tags||[]).slice(0,2).map(t=>'#'+t)].filter(Boolean).map(c=>'<span class="'+(c==='✨ Verified'?'badge-verified':'chip')+'">'+esc(c)+'</span>').join('');
      return '<article class="entry'+(e.verified_badge?' verified':'')+'"><div class="entry-top"><h3><a href="'+esc(e.url)+'" rel="noopener">'+esc(e.name)+'</a></h3>'+(s?'<span class="badge">'+esc(s)+'</span>':'')+'</div><p>'+esc(e.description)+'</p><div class="meta">'+chips+'</div></article>';
    }).join('');
  }

  let loadedOnce = false;
  async function onInput(){
    if (!loadedOnce) { loadedOnce = true; await ensureData(); }
    render();
  }
  qEl.addEventListener('input', onInput);
  dirEl.addEventListener('change', onInput);
  langEl.addEventListener('change', onInput);
  sortEl.addEventListener('change', onInput);
})();
</script>
</body>
</html>
`;
  write(hubPath, hubHtml);

  // 3. 11 dedicated static SEO subpages
  for (const d of directories) {
    const dirEntries = allEntries.filter((e) => e.directory === d.repo);
    const catCounts = new Map(d.categories.map((c) => [c.id, 0]));
    for (const e of dirEntries) {
      catCounts.set(e.category, (catCounts.get(e.category) || 0) + 1);
    }
    const catTitleById = new Map(d.categories.map((c) => [c.id, c.title]));

    const pillsHtml = [
      `<button class="pill active" data-cat="">All (${dirEntries.length})</button>`,
      ...d.categories
        .filter((c) => (catCounts.get(c.id) || 0) > 0)
        .map(
          (c) =>
            `<button class="pill" data-cat="${esc(c.id)}">${esc(c.title)} (${catCounts.get(c.id)})</button>`
        ),
    ].join('\n');

    const renderSubCard = (e) => {
      const starTxt = fmtStars(e.stars);
      const chips = [
        e.verified_badge ? '✨ Verified' : '',
        catTitleById.get(e.category) || e.category,
        e.language,
        e.license,
        ...(e.tags || []).slice(0, 2).map((t) => `#${t}`),
      ]
        .filter(Boolean)
        .map((c) => `<span class="${c === '✨ Verified' ? 'badge-verified' : 'chip'}">${esc(c)}</span>`)
        .join('');
      return `<article class="entry${e.verified_badge ? ' verified' : ''}" id="${esc(e.slug)}" data-cat="${esc(e.category)}" data-stars="${Number.isInteger(e.stars) ? e.stars : -1}" data-verified="${e.verified_badge ? 1 : 0}" data-added="${esc(e.added_at || '')}" data-pushed="${esc(e.pushed_at || '')}" data-name="${esc(e.name.toLowerCase())}" data-search="${esc((e.name + ' ' + e.description + ' ' + (e.tags || []).join(' ') + ' ' + (e.language || '')).toLowerCase())}">
        <div class="entry-top">
          <h3><a href="${safeHref(e.url)}" rel="noopener">${esc(e.name)}</a></h3>
          ${starTxt ? `<span class="badge">${esc(starTxt)}</span>` : ''}
        </div>
        <p>${esc(e.description)}</p>
        <div class="meta">${chips}</div>
      </article>`;
    };

    const dirFeatured = dirEntries.filter((e) => e.verified_badge);
    const dirFeaturedHtml = dirFeatured.length
      ? `<h2 class="section-title">⭐ Featured &amp; Verified</h2>
  <p class="count-line">Projects displaying a verified <code>Listed in</code> badge back to this directory.</p>
  <section class="entry-list">${dirFeatured.map((e) => {
    const starTxt = fmtStars(e.stars);
    return `<article class="entry verified"><div class="entry-top"><h3><a href="${safeHref(e.url)}" rel="noopener">${esc(e.name)}</a></h3>${starTxt ? `<span class="badge">${esc(starTxt)}</span>` : ''}</div><p>${esc(e.description)}</p><div class="meta"><span class="badge-verified">✨ Verified</span><span class="chip">${esc(catTitleById.get(e.category) || e.category)}</span></div></article>`;
  }).join('\n')}</section>`
      : '';

    const cardsHtml = dirEntries.map((e) => renderSubCard(e)).join('\n');

    const pageJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${d.title} (${d.entry_count} Verified Entries)`,
      url: d.web_url,
      description: d.tagline,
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

    const maintenanceLabel =
      typeof d.max_inactive_days === 'number' && d.max_inactive_days > 0
        ? `Active ≤${d.max_inactive_days}d`
        : 'Evergreen allowed';

    const subHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(d.title)} — ${d.entry_count} Live-Verified Open-Source Projects</title>
  <meta name="description" content="${esc(d.tagline)} Browse all ${d.entry_count} verified entries sorted by stars, language, and category." />
  <link rel="canonical" href="${esc(d.web_url)}" />
  <script type="application/ld+json">${JSON.stringify(pageJsonLd)}</script>
  <style>${BASE_CSS}</style>
</head>
<body>
<main>
  <nav class="nav">
    <div><a href="../">← All ${catalog.directory_count} Directories</a> / <strong>${esc(d.repo)}</strong></div>
    <div class="nav-links">
      <a href="${safeHref(d.github_url)}">⭐ Star</a>
      <a href="${safeHref(d.github_url)}">GitHub Repo</a>
      <a href="${safeHref(d.index_url)}">index.json</a>
      <a href="${safeHref(d.llms_url)}">llms.txt</a>
      <a href="https://github.com/${esc(d.full_name)}/issues/new?template=submit.yml">Submit Entry</a>
    </div>
  </nav>
  <header>
    <h1>${esc(d.emoji)} ${esc(d.title)}</h1>
    <p>${esc(d.tagline)}</p>
    <div class="btn-row">
      <a class="btn btn-star" href="${safeHref(d.github_url)}">⭐ Star on GitHub</a>
      <a class="btn btn-primary" href="https://github.com/${esc(d.full_name)}/issues/new?template=submit.yml">Submit via Issue (CI Checks)</a>
      <a class="btn" href="${safeHref(d.github_url)}">View on GitHub</a>
      <a class="btn" href="${safeHref(d.index_url)}">Machine index.json</a>
      <span class="btn">${esc(maintenanceLabel)}</span>
      ${d.require_mcp_signal ? '<span class="btn">MCP Signal Verified</span>' : ''}
    </div>
  </header>

  ${dirFeaturedHtml}

  <div class="controls">
    <input id="q" type="search" placeholder="Filter ${esc(d.title)} by name, keyword, language, or tag..." />
    <select id="sortBy">
      <option value="stars">Sort: Stars</option>
      <option value="added">Sort: Recently added</option>
      <option value="pushed">Sort: Recently updated</option>
      <option value="name">Sort: Name</option>
    </select>
  </div>
  <div id="pills" class="pills">${pillsHtml}</div>
  <p id="status" class="count-line">${dirEntries.length} verified entries.</p>
  <section id="list" class="entry-list">${cardsHtml}</section>

  <footer>
    Part of <a href="../">${OWNER}/awesome</a> ·
    <a href="https://github.com/${OWNER}/awesome-directory-mcp">awesome-directory-mcp</a> ·
    Updated ${TODAY}
  </footer>
</main>
<script>
(function(){
  const qEl = document.getElementById('q');
  const sortEl = document.getElementById('sortBy');
  const pillsEl = document.getElementById('pills');
  const listEl = document.getElementById('list');
  const statusEl = document.getElementById('status');
  const items = Array.from(listEl.children);
  let activeCat = '';

  function update(){
    const q = qEl.value.trim().toLowerCase();
    const tokens = q ? q.split(/\\s+/).filter(Boolean) : [];
    const sort = sortEl.value;
    let shown = 0;

    const sorted = items.slice().sort((a,b) => {
      if (sort === 'added') {
        const ad = String(b.dataset.added||'').localeCompare(String(a.dataset.added||''));
        if (ad !== 0) return ad;
        return Number(b.dataset.stars||-1) - Number(a.dataset.stars||-1);
      }
      if (sort === 'pushed') return String(b.dataset.pushed||'').localeCompare(String(a.dataset.pushed||''));
      if (sort === 'name') return String(a.dataset.name||'').localeCompare(String(b.dataset.name||''));
      const bv = Number(b.dataset.verified||0);
      const av = Number(a.dataset.verified||0);
      if (bv !== av) return bv - av;
      return Number(b.dataset.stars||-1) - Number(a.dataset.stars||-1);
    });
    for (const el of sorted) {
      const catOk = !activeCat || el.dataset.cat === activeCat;
      const hay = el.dataset.search || '';
      const qOk = tokens.every(t => hay.includes(t));
      const vis = catOk && qOk;
      el.style.display = vis ? '' : 'none';
      if (vis) shown++;
      listEl.appendChild(el);
    }
    statusEl.textContent = 'Showing ' + shown + ' of ' + items.length + ' verified entries.';
  }

  qEl.addEventListener('input', update);
  sortEl.addEventListener('change', update);
  pillsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-cat]');
    if (!btn) return;
    activeCat = btn.dataset.cat || '';
    for (const b of pillsEl.querySelectorAll('button')) b.classList.toggle('active', b === btn);
    update();
  });

  const initQ = new URLSearchParams(location.search).get('q');
  if (initQ) { qEl.value = initQ; update(); }
})();
</script>
</body>
</html>
`;
    write(path.join(PAGES_DIR, 'awesome', d.short_slug, 'index.html'), subHtml);
  }

  // 4. sitemap.xml (13 URLs) + robots.txt
  const sitemapUrls = [
    `https://${OWNER}.github.io/`,
    `https://${OWNER}.github.io/awesome/`,
    ...directories.map((d) => d.web_url),
  ];
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map((u) => `  <url>\n    <loc>${esc(u)}</loc>\n    <lastmod>${TODAY}</lastmod>\n  </url>`).join('\n')}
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
    `Synced catalog.json, llms.txt, hub + ${directories.length} static SEO pages (${allEntries.length} total entries, ${sitemapUrls.length} sitemap URLs)`
  );
}

main().catch((err) => {
  console.error('sync-awesome failed:', err);
  process.exit(1);
});
