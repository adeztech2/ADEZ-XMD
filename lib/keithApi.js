// Keith APIs (https://keithhostdeploysite-a8kpl608-dc294965e2c7.herokuapp.com)
// — documented, individually tested provider for the ADEZ XMD media chain.
//
// Only endpoints from the official catalog (/api/raw/apis/{download,search}.json)
// that were live-tested (correct JSON shape AND verified media bytes) are used:
//   ✅ /search/yts               YouTube search rows (title, id, thumbnail, views…)
//   ✅ /download/audio|ytmp3|yta  YouTube audio  → direct MP3 (3.2–3.4 MB verified)
//   ✅ /download/video|ytv        YouTube video  → direct MP4 (17.5 MB verified)
//   ✅ /download/spotify          Spotify track  → direct MP3 (audio/mpeg verified)
//   ✅ /search/spotify            Spotify track lookup
//   ✅ /download/tiktokdl3        TikTok video   → direct MP4
//   ✅ /download/twitter          X/Twitter      → direct MP4
//   ✅ /download/fbdown           Facebook       → result.media.hd / .sd
//   ✅ /download/apple            Apple Music    → result.results[].download.mp3
//   ✅ /search/apple              Apple Music lookup
//   ✅ /download/mfire            MediaFire file
// Known-bad, deliberately NOT used (tested): /download/ytmp4|ytv2 (403 googlevideo
// signed URLs), /download/yta2 (no m4a), /download/yta5|ytv5 (server error),
// /download/instagram (403), /download/pinterest (upstream 403), /download/ncs
// (500), /search/lyrics (upstream down), /download/capcut (404),
// /download/soundcloud (HLS stream + 30 s preview only — not deliverable).
import { pickDownload } from './downloaderChain.js';

export const KEITH_BASE = 'https://keithhostdeploysite-a8kpl608-dc294965e2c7.herokuapp.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function keithFetch(path, params, timeout = 45000) {
  const qs = new URLSearchParams(params).toString();
  const res = await fetch(`${KEITH_BASE}${path}?${qs}`, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(timeout)
  });
  const text = await res.text();
  let d;
  try { d = JSON.parse(text); } catch { throw new Error(`keith: non-JSON reply (HTTP ${res.status})`); }
  if (d.status === false || d.success === false) throw new Error(d.error || d.message || 'keith: request failed');
  if (!(d.status === true || d.success === true || d.creator)) throw new Error('keith: unexpected reply shape');
  return d;
}

// result can be a bare URL string, an object, or a list — normalize.
function keithResult(d) {
  const r = d.result ?? d;
  return r;
}

export function keithLink(data, prefer = 'video') {
  const r = data;
  if (typeof r === 'string' && /^https?:\/\//.test(r)) return r;
  if (Array.isArray(r)) {
    for (const item of r) {
      const l = keithLink(item, prefer);
      if (l) return l;
    }
    return null;
  }
  // known nested shapes first (tested), then the generic scanner
  const hd = r?.media?.hd || r?.media?.url || r?.download?.mp3 || r?.download?.url
    || r?.dl_link || r?.downloadUrl;
  if (hd && /^https?:\/\//.test(hd)) return hd;
  const link = pickDownload(r, prefer) || r?.sd || r?.stream;
  return link && /^https?:\/\//.test(link) ? link : null;
}

// Quick reachability probe: first 64 KB must be media, not an error page.
async function probe(link, timeout = 30000) {
  const res = await fetch(link, {
    headers: { 'User-Agent': UA, Range: 'bytes=0-65535' },
    signal: AbortSignal.timeout(timeout)
  });
  if (!res.ok && res.status !== 206) throw new Error(`keith media probe: HTTP ${res.status}`);
  const head = Buffer.from(await res.arrayBuffer()).slice(0, 64).toString('utf8').toLowerCase();
  if (head.includes('<!doctype') || head.includes('<html')) throw new Error('keith: link returned HTML, not media');
  return link;
}

// YouTube availability gate (tested: oEmbed 200 for real videos, 400/404 for
// gone/invalid ones). Some saver backends fuzzy-match unknown IDs to a random
// video — this rejects unavailable media before we resolve the wrong one.
// Network failure or odd statuses fail open so the chain can still try.
async function assertYtExists(input, timeout = 15000) {
  const url = /^https?:\/\//.test(input) ? input : `https://youtube.com/watch?v=${input}`;
  const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, {
    headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(timeout)
  }).catch(() => null);
  if (res && (res.status === 400 || res.status === 404)) throw new Error('Video unavailable');
  if (res?.ok) {
    const j = await res.json().catch(() => null);
    return j?.title || '';
  }
  return '';
}

// ── YouTube search (.song / .video lookup / .play query path) ────────────────
function viewsToNumber(v) { const n = parseInt(String(v || '').replace(/[^\d]/g, ''), 10); return Number.isFinite(n) ? n : 0; }
function parseDuration(text = '') {
  // "213 seconds (3:33)" → { text: '3:33', seconds: 213 }
  const m = /(\d+)\s*seconds?/.exec(text);
  const seconds = m ? Number(m[1]) : 0;
  const c = /\((\d+:\d+(?::\d+)?)\)/.exec(text);
  return { text: c ? c[1] : (seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : ''), seconds };
}

export async function keithYtSearch(query, { limit = 5, timeout = 40000 } = {}) {
  const d = await keithFetch('/search/yts', { query: String(query || '').trim() }, timeout);
  const rows = Array.isArray(d.result) ? d.result : [];
  if (!rows.length) throw new Error('keith search: no results');
  return rows.slice(0, Math.max(1, Math.min(limit, 20))).map(r => {
    const dur = parseDuration(r.duration);
    const id = r.id || '';
    return {
      id,
      url: r.url || (id ? `https://www.youtube.com/watch?v=${id}` : ''),
      title: r.title || '',
      channel: r.channel || '',
      views: viewsToNumber(r.views),
      viewsText: r.views || '',
      published: r.published || '',
      duration: dur.text || r.duration || '',
      seconds: dur.seconds,
      thumbnail: r.thumbnail || (id ? `https://i.ytimg.com/vi/${id}/hq720.jpg` : '')
    };
  }).filter(r => r.id || r.url);
}

// ── YouTube audio (.play / .song delivery / .ytmp3) ───────────────────────────
export async function keithYtAudio(input, { timeout = 60000 } = {}) {
  const isUrl = /^https?:\/\//.test(input);
  const url = isUrl ? input : `https://youtube.com/watch?v=${input}`;
  const oembedTitle = await assertYtExists(url);
  const q = encodeURIComponent(url);
  let lastErr;
  for (const ep of ['/download/audio', '/download/ytmp3', '/download/yta']) {
    try {
      const d = await keithFetch(ep, { url }, timeout);
      const link = keithLink(keithResult(d), 'audio');
      if (!link) throw new Error('no link');
      await probe(link);
      return { link, title: d.result?.title || oembedTitle || '', provider: 'keith' };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('keith audio: all endpoints failed');
}

// ── YouTube video (.video / .ytmp4 / .yt) ─────────────────────────────────────
export async function keithYtVideo(input, { timeout = 90000 } = {}) {
  const isUrl = /^https?:\/\//.test(input);
  const url = isUrl ? input : `https://youtube.com/watch?v=${input}`;
  const oembedTitle = await assertYtExists(url);
  let lastErr;
  for (const ep of ['/download/video', '/download/ytv']) {
    try {
      const d = await keithFetch(ep, { url }, timeout);
      const link = keithLink(keithResult(d), 'video');
      if (!link) throw new Error('no link');
      await probe(link);
      return { link, title: d.result?.title || oembedTitle || '', provider: 'keith' };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('keith video: all endpoints failed');
}

// ── Spotify (.spotify / .play fallback) ───────────────────────────────────────
export async function keithSpotify(input, { timeout = 60000 } = {}) {
  const text = String(input || '').trim();
  let trackUrl = text, title = '', artist = '', thumbnail = '';
  if (!/open\.spotify\.com/i.test(text)) {
    const s = await keithFetch('/search/spotify', { q: text }, timeout);
    const first = Array.isArray(s.result) ? s.result[0] : null;
    if (!first) throw new Error('keith spotify: no results');
    trackUrl = first.url || first.link || '';
    title = first.title || ''; artist = first.artist || '';
    thumbnail = first.thumbnail || first.cover || '';
    if (!trackUrl) throw new Error('keith spotify: no track url');
  }
  const d = await keithFetch('/download/spotify', { url: trackUrl }, timeout);
  const link = keithLink(keithResult(d), 'audio');
  if (!link) throw new Error('keith spotify: no download link');
  await probe(link);
  return { link, title, artist, thumbnail, provider: 'keith' };
}

// ── TikTok (.tikdl / .tikaudio / .aio) ────────────────────────────────────────
export async function keithTiktok(url, { timeout = 60000 } = {}) {
  const d = await keithFetch('/download/tiktokdl3', { url }, timeout);
  const link = keithLink(keithResult(d), 'video');
  if (!link) throw new Error('keith tiktok: no link');
  await probe(link);
  return { link, title: d.result?.title || 'TikTok Video', provider: 'keith' };
}

// ── Twitter/X (.twtdl / .aio) ─────────────────────────────────────────────────
export async function keithTwitter(url, { timeout = 60000 } = {}) {
  const d = await keithFetch('/download/twitter', { url }, timeout);
  const link = keithLink(keithResult(d), 'video');
  if (!link) throw new Error('keith twitter: no link');
  await probe(link);
  return { link, title: d.result?.title || 'Twitter/X Video', provider: 'keith' };
}

// ── Facebook (.fbdl / .aio) ───────────────────────────────────────────────────
export async function keithFacebook(url, { timeout = 60000 } = {}) {
  const d = await keithFetch('/download/fbdown', { url }, timeout);
  const link = keithLink(keithResult(d), 'video');
  if (!link) throw new Error('keith facebook: no link');
  await probe(link);
  return { link, title: (d.result?.title || 'Facebook Video').slice(0, 100), provider: 'keith' };
}

// ── Apple Music (.applemusic) ────────────────────────────────────────────────
export async function keithApple(input, { timeout = 60000 } = {}) {
  const text = String(input || '').trim();
  let albumUrl = text, meta = null;
  if (!/music\.apple\.com/i.test(text)) {
    const s = await keithFetch('/search/apple', { q: text }, timeout);
    const list = s.result?.results || s.result || [];
    meta = Array.isArray(list) ? list[0] : null;
    albumUrl = meta?.url || '';
    if (!albumUrl) throw new Error('keith apple: no results');
  }
  const d = await keithFetch('/download/apple', { url: albumUrl }, timeout);
  const track = d.result?.results?.[0] || d.result || {};
  const link = keithLink(track, 'audio');
  if (!link) throw new Error('keith apple: no download link');
  await probe(link);
  return {
    link,
    title: track.title || meta?.title || '',
    artist: track.artist || meta?.artist || '',
    thumbnail: track.cover || meta?.cover || '',
    provider: 'keith'
  };
}

// ── MediaFire (.mediafire) ────────────────────────────────────────────────────
export async function keithMediafire(url, { timeout = 60000 } = {}) {
  const d = await keithFetch('/download/mfire', { url }, timeout);
  const r = keithResult(d);
  const link = keithLink(r, 'video');
  if (!link) throw new Error('keith mediafire: no link');
  await probe(link);
  return {
    link,
    name: r.fileName || r.name || r.filename || 'file',
    size: r.filesize || r.size || '',
    provider: 'keith'
  };
}
