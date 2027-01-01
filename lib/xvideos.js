const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function fetchHtml(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html', 'Accept-Language': 'en-US,en;q=0.9', Referer: 'https://www.xvideos.com/' },
    signal: AbortSignal.timeout(45000),
    redirect: 'follow'
  });
  if (res.status === 403 || res.status === 451) throw new Error('restricted');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

const unescape = (s) => String(s || '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\\\//g, '/').trim();

export function parseVideoPage(html) {
  const pick = (re) => { const m = html.match(re); return m ? unescape(m[1]) : null; };
  const title = pick(/html5player\.setVideoTitle\('([^']*)'\)/)
    || pick(/<meta property="og:title" content="([^"]*)"/)
    || pick(/<title>([^<]*)<\/title>/);
  const high = pick(/html5player\.setVideoUrlHigh\('([^']*)'\)/);
  const low = pick(/html5player\.setVideoUrlLow\('([^']*)'\)/);
  const hls = pick(/html5player\.setVideoHLS\('([^']*)'\)/);
  const thumb = pick(/html5player\.setThumbUrl169\('([^']*)'\)/)
    || pick(/<meta property="og:image" content="([^"]*)"/);
  const duration = pick(/html5player\.setVideoDuration\((\d+)\)/);
  return { title, url: high || low || null, high, low, hls, thumb, duration: duration ? Number(duration) : null };
}

export function parseSearchPage(html, limit = 10) {
  const out = [];
  const seen = new Set();
  const re = /href="(\/video[0-9a-zA-Z]+\/[^"]*)"[^>]*?(?:title="([^"]*)")?/g;
  let m;
  while ((m = re.exec(html)) && out.length < limit) {
    const path = m[1];
    if (seen.has(path)) continue;
    // title may be in a following anchor; grab nearby title attr / text
    const window_ = html.slice(m.index, m.index + 600);
    const title = unescape(m[2] || (window_.match(/title="([^"]{3,})"/) || [])[1]
      || (window_.match(/>([^<]{3,120})<\/a>/) || [])[1] || '');
    if (!title) continue;
    seen.add(path);
    const dur = (window_.match(/class="duration">([^<]+)</) || [])[1];
    out.push({ title, url: `https://www.xvideos.com${path}`, duration: dur ? dur.trim() : null });
  }
  return out;
}

export async function xvSearch(query, limit = 10) {
  const html = await fetchHtml(`https://www.xvideos.com/?k=${encodeURIComponent(query)}`);
  return parseSearchPage(html, limit);
}

export async function xvVideo(link) {
  const html = await fetchHtml(link);
  const info = parseVideoPage(html);
  if (!info.url) throw new Error('no direct video found (may be restricted or removed)');
  return info;
}
