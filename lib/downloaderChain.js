import { ytAudioLocal, ytVideoLocal, ytSearchLocal } from './ytdlpLocal.js';
import { getProxy, markBad, proxyDispatcher } from './proxyPool.js';
import { search as xcasperSearch, resolveDownload, streamUrl, normalizeQuality, parseTitleFromFilename, ytmSearch, ytmAudioStreamUrl } from './xcasperApi.js';
import { keithYtSearch, keithYtAudio, keithYtVideo, keithSpotify, keithTiktok, keithTwitter, keithFacebook, keithApple, keithMediafire } from './keithApi.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const NEXRAY = 'https://api.nexray.eu.cc';

export async function dlFetchJson(url, { headers = {}, timeout = 45000 } = {}) {
  const attempt = async () => {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json', ...headers },
      signal: AbortSignal.timeout(timeout)
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`invalid JSON (HTTP ${res.status})`);
    }
    if (!res.ok || data?.status === false) {
      throw new Error(data?.error || data?.message || `HTTP ${res.status}`);
    }
    return data;
  };
  try {
    return await attempt();
  } catch (e) {
    if (/HTTP (403|429)/.test(String(e?.message || ''))) {
      await new Promise(r => setTimeout(r, 2000));
      return attempt();
    }
    throw e;
  }
}

const DEFAULT_MAX_BYTES = 100 * 1024 * 1024; // WhatsApp media ceiling guard

async function downloadOnce(url, { timeout = 120000, headers = {}, minBytes = 10000, maxBytes = DEFAULT_MAX_BYTES, proxy = null } = {}) {
  const opts = {
    headers: { 'User-Agent': UA, Accept: '*/*', ...headers },
    signal: AbortSignal.timeout(timeout)
  };
  if (proxy) {
    const dispatcher = await proxyDispatcher(proxy).catch(() => null);
    if (!dispatcher) throw new Error('proxy unavailable');
    opts.dispatcher = dispatcher;
  }
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error(`download HTTP ${res.status}`);
  const declared = Number(res.headers.get('content-length') || 0);
  if (declared && declared > maxBytes) throw new Error(`media too large (${Math.round(declared / 1048576)}MB, cap ${Math.round(maxBytes / 1048576)}MB)`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length) throw new Error('download empty');
  const head = buf.slice(0, 64).toString('utf8').toLowerCase();
  if (head.includes('<!doctype') || head.includes('<html')) throw new Error('download returned HTML not media');
  if (buf.length < minBytes) throw new Error(`media too small (${buf.length} bytes)`);
  if (buf.length > maxBytes) throw new Error(`media too large (${Math.round(buf.length / 1048576)}MB)`);
  return buf;
}

export async function dlDownload(url, { timeout = 120000, headers = {}, minBytes = 10000 } = {}) {
  try {
    return await downloadOnce(url, { timeout, headers, minBytes });
  } catch (e) {
    const proxy = await getProxy().catch(() => null);
    if (!proxy) throw e;
    try {
      return await downloadOnce(url, { timeout, headers, minBytes, proxy });
    } catch {
      markBad(proxy);
      throw e;
    }
  }
}

async function verifyOnce(link, { headers = {}, proxy = null } = {}) {
  const opts = {
    headers: { 'User-Agent': UA, Accept: '*/*', Range: 'bytes=0-65535', ...headers },
    signal: AbortSignal.timeout(30000)
  };
  if (proxy) {
    const dispatcher = await proxyDispatcher(proxy).catch(() => null);
    if (!dispatcher) throw new Error('proxy unavailable');
    opts.dispatcher = dispatcher;
  }
  const res = await fetch(link, opts);
  if (!res.ok && res.status !== 206) throw new Error(`link HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const head = buf.slice(0, 64).toString('utf8').toLowerCase();
  if (head.includes('<!doctype') || head.includes('<html')) throw new Error('link returned HTML not media');
  if (buf.length < 1000) throw new Error('link media too small');
  return true;
}

export async function verifyLink(link, { headers = {} } = {}) {
  if (!link || !/^https?:\/\//i.test(link)) throw new Error('no link');
  try {
    return await verifyOnce(link, { headers });
  } catch (e) {
    const proxy = await getProxy().catch(() => null);
    if (!proxy) throw e;
    try {
      return await verifyOnce(link, { headers, proxy });
    } catch {
      markBad(proxy);
      throw e;
    }
  }
}

// Validate downloaded media BEFORE it is handed to WhatsApp: rejects HTML error
// pages, empty payloads and containers that contradict the requested kind.
// hint: 'audio'|'mp3' or 'video'|'mp4' — unknown containers (e.g. webm) pass.
export function validateMediaBuffer(buf, hint = '') {
  if (!buf || buf.length < 1024) throw new Error('media too small to be valid');
  const head = buf.subarray(0, 12);
  const s = head.toString('latin1');
  if (/^\s*(<!DOCTYPE|<html|<\?xml)/i.test(s)) throw new Error('media response is HTML, not media');
  const mp4 = s.slice(4, 8) === 'ftyp';
  const mp3 = s.startsWith('ID3') || (head[0] === 0xFF && (head[1] & 0xE0) === 0xE0);
  if (/video|mp4/i.test(hint) && !mp4) throw new Error('expected MP4 video but stream is not a valid MP4 container');
  if (/audio|mp3/i.test(hint) && !mp3 && !mp4) throw new Error('expected MP3 audio but stream is not a valid audio container');
  return true;
}

export async function mediaBuffer(media) {
  if (media?.buffer) {
    validateMediaBuffer(media.buffer, media?.mimetype || '');
    return media.buffer;
  }
  if (!media?.link) throw new Error('no media link');
  const buf = await dlDownload(media.link, { headers: media.referer ? { Referer: media.referer } : {} });
  validateMediaBuffer(buf, media?.mimetype || '');
  return buf;
}

export async function tryChain(label, attempts) {
  const errors = [];
  for (const attempt of attempts) {
    try {
      const out = await attempt();
      if (out) return out;
      errors.push('empty result');
    } catch (e) {
      errors.push(e?.message || String(e));
    }
  }
  throw new Error(`${label}: ${errors.join(' | ')}`);
}

export function pickLink(obj, keys) {
  if (!obj || typeof obj !== 'object') return null;
  for (const key of keys) {
    const v = obj[key];
    if (typeof v === 'string' && /^https?:\/\//i.test(v)) return v;
  }
  return null;
}

export function extractYtId(url) {
  const m = String(url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|v\/|live\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

export function isYoutubeUrl(text) {
  return /(?:https?:\/\/)?(?:youtu\.be\/|(?:www\.|m\.)?youtube\.com\/)/i.test(String(text || ''));
}

// ---- X CASPER (https://ytv.xcasper.space) — primary YouTube source ----

// Concurrent identical requests share one resolution instead of duplicating the
// converter call + download (the map self-cleans when each promise settles).
const inflight = new Map();
function dedupe(key, fn) {
  if (inflight.has(key)) return inflight.get(key);
  const p = Promise.resolve().then(fn).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

// Metadata for direct URL/ID input (no search hit available): the converter's
// info=1 response embeds "Title - Channel" in its filename, and the thumbnail
// follows YouTube's static i.ytimg.com pattern — no HTML scraping needed.
function thumbnailFor(id) {
  return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
}

async function xcasperAudioById(id, meta = null) {
  const info = await resolveDownload(id, { format: 'mp3', bitrate: '320' });
  const parsed = parseTitleFromFilename(info.filename);
  meta = meta || {};
  return {
    link: streamUrl(id, { format: 'mp3', bitrate: '320' }),
    title: meta.title || parsed.title,
    duration: meta.duration || '',
    thumbnail: meta.thumbnail || thumbnailFor(id),
    channel: meta.channel || parsed.channel || '',
    videoUrl: `https://youtube.com/watch?v=${id}`,
    mimetype: 'audio/mpeg',
    provider: 'xcasper'
  };
}

async function xcasperVideoById(id, quality = '720', meta = null) {
  const q = normalizeQuality(quality, meta?.seconds);
  const info = await resolveDownload(id, { format: 'mp4', quality: q });
  const parsed = parseTitleFromFilename(info.filename);
  meta = meta || {};
  return {
    link: streamUrl(id, { format: 'mp4', quality: q }),
    title: meta.title || parsed.title,
    duration: meta.duration || '',
    thumbnail: meta.thumbnail || thumbnailFor(id),
    channel: meta.channel || parsed.channel || '',
    videoUrl: `https://youtube.com/watch?v=${id}`,
    quality: q,
    mimetype: 'video/mp4',
    provider: 'xcasper'
  };
}

// https://ytm.xcasper.space — verified audio-only fallback: bare /api/download/:id
// streams an MP3 directly (no quality selection) but serves an HTML landing page
// for ids it cannot convert — each candidate is therefore pre-flighted with a tiny
// cancelled read that also checks content type and magic bytes.
async function probeStream(url, { bytes = 65536, timeout = 30000 } = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: '*/*', Range: `bytes=0-${bytes - 1}` },
    signal: AbortSignal.timeout(timeout)
  });
  if (!res.ok && res.status !== 206) throw new Error(`stream HTTP ${res.status}`);
  const ct = String(res.headers.get('content-type') || '');
  if (/text\/html|application\/xhtml/i.test(ct)) throw new Error('stream endpoint returned an HTML page');
  const reader = res.body?.getReader();
  if (!reader) throw new Error('stream body unavailable');
  let size = 0;
  let first = null;
  try {
    while (size < bytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!first && value?.length) first = Buffer.from(value);
      size += value.length;
    }
  } finally {
    try { await reader.cancel(); } catch {}
  }
  if (size < 1024) throw new Error(`stream probe too small (${size} bytes)`);
  const head = (first || Buffer.alloc(0)).subarray(0, 16).toString('latin1');
  if (/^\s*(<!DOCTYPE|<html|<\?xml)/i.test(head)) throw new Error('stream payload is HTML, not media');
  if (!(head.startsWith('ID3') || (first[0] === 0xFF && (first[1] & 0xE0) === 0xE0))) throw new Error('stream payload is not MP3 audio');
  return true;
}

async function ytmAudioById(id, meta = {}) {
  await probeStream(ytmAudioStreamUrl(id));
  return {
    link: ytmAudioStreamUrl(id),
    title: meta.title || 'YouTube Audio',
    duration: meta.duration || '',
    thumbnail: meta.thumbnail || '',
    channel: meta.channel || '',
    videoUrl: `https://youtube.com/watch?v=${id}`,
    mimetype: 'audio/mpeg',
    provider: 'xcasper-ytm'
  };
}

async function ytmAudioByQuery(query) {
  const results = await ytmSearch(query);
  if (!results.length) throw new Error('YTM search: no results');
  const errors = [];
  for (const hit of results.slice(0, 3)) { // first candidates whose stream actually works
    try {
      return await ytmAudioById(hit.id, hit);
    } catch (e) {
      errors.push(`${hit.id}: ${e?.message || e}`);
    }
  }
  throw new Error(`YTM: no candidate streamed (${errors.join(' | ')})`);
}

async function xcasperAudioByQuery(query) {
  const results = await xcasperSearch(query);
  const first = results[0];
  if (!first) throw new Error('X CASPER search: no results');
  // reuse the search hit as metadata — skips a redundant yt-search lookup
  return xcasperAudioById(first.id, {
    title: first.title, channel: first.channel, duration: first.duration, seconds: first.seconds, thumbnail: first.thumbnail
  });
}

// ---- Shared YouTube search (used by .yts, .song, .video and the audio fallback) ----
// Primary provider: X CASPER /api/search (ytv.xcasper.space). Fallbacks: the YTM
// host's /api/search, then the local yt-dlp binary — deliberately NOT yt-search,
// whose HTML scraping of youtube.com via node's HTTP parser triggers
// "Parse Error: Header overflow" on YouTube's oversized response headers.

function viewsToNumber(v) {
  const n = parseInt(String(v || '').replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
}

function secondsToTimestamp(s) {
  s = Math.round(Number(s) || 0);
  if (s <= 0) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

function searchRow(id, h = {}) {
  return {
    id: id || '',
    url: id ? `https://www.youtube.com/watch?v=${id}` : (h.url || ''),
    title: h.title || '',
    channel: h.channel || '',
    views: viewsToNumber(h.views),
    viewsText: h.views || '',
    published: h.published || '',
    duration: h.duration || secondsToTimestamp(h.seconds),
    seconds: Number(h.seconds) || 0,
    thumbnail: h.thumbnail || (id ? thumbnailFor(id) : '')
  };
}

export async function youtubeSearch(query, { limit = 5, timeout = 30000 } = {}) {
  const text = String(query || '').trim();
  if (!text) throw new Error('Empty search query');
  const cap = Math.max(1, Math.min(Number(limit) || 5, 20));
  return tryChain('YouTube search', [
    async () => {
      const rows = await xcasperSearch(text, { timeout });
      if (!rows.length) throw new Error('no results');
      return rows.slice(0, cap).map(r => searchRow(r.id, r));
    },
    async () => {
      const rows = await ytmSearch(text, { timeout });
      if (!rows.length) throw new Error('no results');
      return rows.slice(0, cap).map(r => searchRow(r.id, r));
    },
    async () => {
      const rows = await keithYtSearch(text, { limit: cap, timeout });
      if (!rows.length) throw new Error('no results');
      return rows;
    },
    async () => {
      const hits = await ytSearchLocal(text, cap);
      if (!hits.length) throw new Error('no results');
      return hits.map(h => searchRow(extractYtId(h.url), {
        title: h.title, channel: h.author, seconds: h.duration
      }));
    }
  ]);
}

// Not async on purpose: the returned promise IS the shared in-flight promise,
// so concurrent identical calls can await the exact same object.
export function resolveYoutubeAudio(input) {
  const text = String(input || '').trim();
  const key = 'audio:' + (isYoutubeUrl(text) ? 'id:' + (extractYtId(text) || 'bad') : 'q:' + text.toLowerCase());
  return dedupe(key, async () => {
    if (isYoutubeUrl(text)) {
      const id = extractYtId(text);
      if (!id) throw new Error('Invalid YouTube URL');
      return tryChain('YouTube audio', [
        () => xcasperAudioById(id),
        () => ytmAudioById(id),
        () => keithYtAudio(`https://youtube.com/watch?v=${id}`),
        async () => ({ ...(await ytAudioLocal(`https://youtube.com/watch?v=${id}`)), provider: 'yt-dlp' })
      ]);
    }
    return tryChain('YouTube audio', [
      () => xcasperAudioByQuery(text),
      () => ytmAudioByQuery(text),
      async () => {
        // keith needs a concrete video URL — resolve the query through its search first
        const hits = await keithYtSearch(text, { limit: 1 });
        if (!hits.length || !hits[0].url) throw new Error('keith search: no results');
        return keithYtAudio(hits[0].url);
      },
      async () => {
        const hits = await youtubeSearch(text, { limit: 1 });
        if (!hits.length || !hits[0].id) throw new Error('no YouTube search results');
        return xcasperAudioById(hits[0].id);
      },
      async () => {
        const hits = await ytSearchLocal(text, 1);
        if (!hits.length) throw new Error('yt-dlp search: no results');
        return { ...(await ytAudioLocal(hits[0].url)), provider: 'yt-dlp' };
      }
    ]);
  });
}

export function resolveYoutubeVideo(url, quality = '720', meta = null) {
  const id = extractYtId(url);
  if (!id) throw new Error('Invalid YouTube URL');
  return dedupe('video:' + id + ':' + normalizeQuality(quality), async () => {
    return tryChain('YouTube video', [
      () => xcasperVideoById(id, quality, meta),
      () => keithYtVideo(`https://youtube.com/watch?v=${id}`),
      async () => ({ ...(await ytVideoLocal(`https://youtube.com/watch?v=${id}`)), provider: 'yt-dlp' })
    ]);
  });
}

async function tikwm(url) {
  const d = await dlFetchJson(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`, { timeout: 45000 });
  if (d.code !== 0 || !d.data) throw new Error(d.msg || 'tikwm failed');
  const v = d.data;
  const link = v.hdplay || v.play;
  if (!link) throw new Error('tikwm: no video link');
  await verifyLink(link);
  return {
    link,
    music: v.music || v.music_info?.play || '',
    musicTitle: v.music_info?.title || '',
    title: v.title || 'TikTok Video',
    cover: v.cover || v.origin_cover || '',
    duration: v.duration || '',
    author: v.author?.nickname || v.author?.unique_id || 'Unknown',
    views: v.play_count ?? 'N/A',
    likes: v.digg_count ?? 'N/A',
    provider: 'tikwm'
  };
}

async function tiktokScrape(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': MOBILE_UA, Accept: 'text/html' },
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) throw new Error(`tiktok page HTTP ${res.status}`);
  const html = await res.text();
  const m = html.match(/"playAddr":"([^"]+)"/) || html.match(/"downloadAddr":"([^"]+)"/);
  if (!m) throw new Error('tiktok scrape: no playAddr');
  const link = m[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/');
  await verifyLink(link, { headers: { Referer: 'https://www.tiktok.com/' } });
  const titleM = html.match(/"desc":"([^"]{1,200})"/);
  const authorM = html.match(/"nickname":"([^"]{1,80})"/);
  const musicM = html.match(/"playUrl":"([^"]+)"/);
  return {
    link,
    music: musicM ? musicM[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/') : '',
    musicTitle: '',
    title: titleM ? titleM[1] : 'TikTok Video',
    cover: '',
    duration: '',
    author: authorM ? authorM[1] : 'Unknown',
    views: 'N/A',
    likes: 'N/A',
    provider: 'scrape',
    referer: 'https://www.tiktok.com/'
  };
}

async function nexrayTiktok(url) {
  const d = await dlFetchJson(`${NEXRAY}/downloader/tiktok?url=${encodeURIComponent(url)}`, { timeout: 60000 });
  const r = d.result || {};
  const link = pickLink(r, ['data', 'url', 'video', 'play', 'hdplay', 'download_url']);
  if (!link) throw new Error('nexray tiktok: no link');
  await verifyLink(link);
  return {
    link,
    music: r.music_info?.url || r.music || '',
    musicTitle: r.music_info?.title || '',
    title: r.title || 'TikTok Video',
    cover: r.cover || '',
    duration: r.duration || '',
    author: r.author?.nickname || r.author?.unique_id || 'Unknown',
    views: r.stats?.views ?? 'N/A',
    likes: r.stats?.likes ?? 'N/A',
    provider: 'nexray'
  };
}

export async function resolveTiktok(url) {
  return tryChain('TikTok', [
    () => tikwm(url),
    () => tiktokScrape(url),
    () => nexrayTiktok(url),
    () => keithTiktok(url)
  ]);
}

export async function resolvePinterestSearch(query) {
  const d = await dlFetchJson(`${NEXRAY}/search/pinterest?q=${encodeURIComponent(query)}`, { timeout: 45000 });
  const list = Array.isArray(d.result) ? d.result : [];
  const out = list.map(item => {
    if (typeof item === 'string') return { image: item, pin: '' };
    return {
      image: item.images_url || item.image || item.thumbnail || item.url || item.media || '',
      pin: item.pin || item.link || '',
      title: item.grid_title || item.title || item.description || ''
    };
  }).filter(x => x.image && /^https?:\/\//i.test(x.image));
  if (!out.length) throw new Error('pinterest search: no results');
  return out;
}

async function pinterestScrape(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html' },
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) throw new Error(`pinterest page HTTP ${res.status}`);
  const html = await res.text();
  let video = html.match(/<meta property="og:video" content="([^"]+)"/)?.[1] || html.match(/"videoUrl":"([^"]+)"/)?.[1] || '';
  let image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] || '';
  if (!video) {
    const vm = html.match(/https:\\?\/\\?\/v\.pinimg\.com\\?\/videos\\?\/[^"\\]+\.mp4/);
    if (vm) video = vm[0].replace(/\\\//g, '/');
  }
  if (!image) {
    const im = html.match(/https:\/\/i\.pinimg\.com\/originals\/[^\s"')\\]+/);
    if (im) image = im[0];
  }
  const title = html.match(/<meta property="og:title" content="([^"]+)"/)?.[1] || 'Pinterest';
  if (!video && !image) throw new Error('pinterest scrape: no media');
  return { video, image, title, provider: 'scrape' };
}

export async function resolvePinterestPin(url) {
  return tryChain('Pinterest pin', [
    async () => {
      const d = await dlFetchJson(`${NEXRAY}/downloader/pinterest?url=${encodeURIComponent(url)}`, { timeout: 45000 });
      const r = d.result || {};
      const video = pickLink(r, ['video', 'video_url', 'download_url']);
      const image = pickLink(r, ['image', 'thumbnail', 'url']);
      if (!video && !image) throw new Error('nexray pinterest: no media');
      return { video: video || '', image: image || '', title: r.title || r.description || 'Pinterest', provider: 'nexray' };
    },
    () => pinterestScrape(url)
  ]);
}

export async function resolveInstagram(url) {
  return tryChain('Instagram', [
    async () => {
      const d = await dlFetchJson(`${NEXRAY}/downloader/instagram?url=${encodeURIComponent(url)}`, { timeout: 60000 });
      return normalizeIg(d);
    },
    async () => {
      const d = await dlFetchJson(`${NEXRAY}/downloader/v2/instagram?url=${encodeURIComponent(url)}`, { timeout: 60000 });
      return normalizeIg(d);
    }
  ]);
}

function normalizeIg(d) {
  const r = d.result || {};
  const raw = r.media || r.urls || r.data || [];
  const media = (Array.isArray(raw) ? raw : [raw]).map(item => {
    if (typeof item === 'string') return { url: item, type: /\.mp4/i.test(item) ? 'mp4' : 'jpg' };
    const u = item?.url || item?.download_url || item?.link || '';
    return { url: u, type: item?.type === 'mp4' || /\.mp4/i.test(u) ? 'mp4' : 'jpg' };
  }).filter(x => x.url);
  if (!media.length) throw new Error('instagram: no media');
  return { media, title: r.title || r.caption || 'Instagram Post', username: r.username || r.author || 'unknown', likes: r.likes, comment: r.comment || r.comments };
}

const FB_API = (process.env.XCASPER_FB_API_URL || 'https://fb.xcasper.space').replace(/\/+$/, '');

async function expandFacebookShare(url) {
  if (!/facebook\.com\/share\//i.test(url)) return url;
  try {
    const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': MOBILE_UA, Accept: 'text/html' }, signal: AbortSignal.timeout(10000) });
    try { await res.body?.cancel(); } catch {}
    const final = String(res.url || '');
    if (/^https?:\/\/([a-z0-9-]+\.)?facebook\.com\//i.test(final) && !/\/share\/|login|checkpoint|recover/i.test(final)) return final;
  } catch {}
  return url;
}

function pickFacebookLink(d) {
  const ok = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);
  if (ok(d?.chosen)) return d.chosen;
  const links = (Array.isArray(d?.links) ? d.links : []).filter(l => ok(l?.url));
  const height = (l) => parseInt(String(l.quality || l.label || '').match(/(\d{3,4})/)?.[1] || '0', 10);
  links.sort((a, b) => height(b) - height(a));
  return links[0]?.url || null;
}

async function xcasperFacebook(endpoint, url, quality = '720') {
  const api = `${FB_API}/${endpoint}?url=${encodeURIComponent(url)}&quality=${quality}`;
  let d;
  try {
    d = await dlFetchJson(api, { timeout: 60000 });
  } catch (e) {
    throw new Error(`${endpoint}: ${e?.message || e}`);
  }
  if (d?.success === false || (d?.error && !d?.links && !d?.chosen)) throw new Error(`${endpoint}: ${d.error || 'failed'}`);
  const link = pickFacebookLink(d);
  if (!link) throw new Error(`${endpoint}: no video link`);
  await verifyLink(link);
  return { link, title: d.title || 'Facebook Video', duration: d.duration || '', provider: 'xcasper' };
}

export async function resolveFacebook(url) {
  const target = await expandFacebookShare(url);
  return tryChain('Facebook', [
    () => xcasperFacebook('scrape-best', target),
    () => xcasperFacebook('scrape-direct', target),
    () => xcasperFacebook('scrape-snap', target),
    () => resolveFacebookNexray(target),
    () => keithFacebook(target)
  ]);
}

async function resolveFacebookNexray(url) {
  const d = await dlFetchJson(`${NEXRAY}/downloader/facebook?url=${encodeURIComponent(url)}`, { timeout: 60000 });
  const r = d.result || {};
  const list = Array.isArray(r.download_url) ? r.download_url : Array.isArray(r.media) ? r.media : [];
  let link = pickLink(r, ['url', 'video', 'download_url', 'hd', 'sd']);
  if (!link && list.length) {
    const best = [...list].sort((a, b) => String(b.quality || b.resolusi || '').localeCompare(String(a.quality || a.resolusi || '')))[0];
    link = best?.url || best?.download_url;
  }
  if (!link) throw new Error('facebook: no video link');
  await verifyLink(link);
  return { link, title: r.title || 'Facebook Video', duration: r.duration || '', provider: 'nexray' };
}

export async function resolveTwitter(url) {
  return tryChain('Twitter/X', [
    async () => {
      const d = await dlFetchJson(`${NEXRAY}/downloader/twitter?url=${encodeURIComponent(url)}`, { timeout: 60000 });
      const r = d.result || {};
      const list = Array.isArray(r.download_url) ? r.download_url : [];
      const best = list.find(u => /mp4/i.test(String(u.type || u.name || ''))) || list[0];
      const link = best?.url || best?.download_url || pickLink(r, ['url', 'video']);
      if (!link) throw new Error('twitter: no video link');
      await verifyLink(link);
      return { link, title: r.title || 'Twitter/X Video', duration: r.duration || '', quality: best?.resolusi || best?.name || 'HD', provider: 'nexray' };
    },
    () => keithTwitter(url)
  ]);
}

export async function resolveSpotify(input) {
  const text = String(input || '').trim();
  const isUrl = /open\.spotify\.com/i.test(text);
  return tryChain('Spotify', [
    async () => {
      let trackUrl = text;
      let title = '';
      let artist = '';
      if (!isUrl) {
        const s = await dlFetchJson(`${NEXRAY}/search/spotify?q=${encodeURIComponent(text)}`, { timeout: 45000 });
        const first = Array.isArray(s.result) ? s.result[0] : null;
        if (!first) throw new Error('spotify search: no results');
        trackUrl = first.url || first.link || '';
        title = first.title || '';
        artist = first.artist || '';
        if (!trackUrl) throw new Error('spotify search: no track url');
      }
      const d = await dlFetchJson(`${NEXRAY}/downloader/spotify?url=${encodeURIComponent(trackUrl)}`, { timeout: 60000 });
      const r = d.result || {};
      const link = pickLink(r, ['download', 'download_url', 'url', 'audio', 'link']);
      if (!link) throw new Error('spotify dl: no link');
      await verifyLink(link);
      return { link, title: r.title || title || 'Spotify Track', artist: r.artist || artist || '', thumbnail: r.thumbnail || r.cover || '', provider: 'nexray' };
    },
    () => keithSpotify(text),
    async () => {
      let q = text;
      if (isUrl) {
        const s = await dlFetchJson(`${NEXRAY}/search/spotify?q=${encodeURIComponent(text)}`, { timeout: 45000 }).catch(() => null);
        const first = Array.isArray(s?.result) ? s.result[0] : null;
        if (first?.title) q = `${first.artist || ''} ${first.title}`.trim();
      }
      const media = await resolveYoutubeAudio(q);
      return { ...media, artist: '', provider: 'youtube-fallback' };
    }
  ]);
}

export async function resolveAppleMusic(url) {
  return tryChain('Apple Music', [
    () => resolveNexrayDownload('/downloader/applemusic', url, { prefer: 'audio', timeout: 90000 }),
    () => keithApple(url)
  ]);
}

export async function resolveMediafire(url) {
  return tryChain('MediaFire', [
    // keith first: nexray resolves but its links frequently 403 at download
    // time (verified in testing); keith links deliver fully. nexray stays.
    () => keithMediafire(url),
    async () => {
      const d = await dlFetchJson(`${NEXRAY}/downloader/mediafire?url=${encodeURIComponent(url)}`, { timeout: 60000 });
      const r = d.result || {};
      const link = pickLink(r, ['url', 'download_url', 'download', 'link']);
      if (!link) throw new Error('mediafire: no link');
      return { link, name: r.name || r.filename || r.title || 'file', size: r.size || r.filesize || '', provider: 'nexray' };
    }
  ]);
}

export async function nexrayGet(path, params = {}, timeout = 45000) {
  const qs = new URLSearchParams(params).toString();
  const d = await dlFetchJson(`${NEXRAY}${path}${qs ? `?${qs}` : ''}`, { timeout });
  return d.result;
}

const RES_RE = /(1080|720|480|360|270|240|144)p/i;

function mediaScore(item, prefer) {
  const type = String(item?.type || item?.mime_type || item?.mimetype || '').toLowerCase();
  const name = String(item?.name || item?.quality || item?.resolusi || item?.label || '').toLowerCase();
  let score = 0;
  if (prefer === 'audio') {
    if (type.includes('audio') || type.includes('mp3') || name.includes('mp3')) score += 1000;
  } else if (type.includes('video') || type.includes('mp4')) {
    score += 1000;
  }
  if (name.includes('mp4') || name.includes('video')) score += 200;
  const match = name.match(RES_RE);
  if (match) score += Number(match[1]);
  if (item?.url || item?.download_url) score += 1;
  return score;
}

export function pickDownload(data, prefer = 'video') {
  if (!data) return null;
  const list = Array.isArray(data.download_url) ? data.download_url : Array.isArray(data.downloads) ? data.downloads : Array.isArray(data.media) ? data.media : Array.isArray(data.urls) ? data.urls : [];
  if (list.length) {
    const best = [...list].sort((a, b) => mediaScore(b, prefer) - mediaScore(a, prefer))[0];
    const picked = best?.url || best?.download_url || best?.downloadUrl;
    if (picked) return picked;
  }
  if (prefer === 'audio') {
    const audio = Array.isArray(data.audio) ? data.audio[0] : data.audio;
    if (audio?.url) return audio.url;
    if (typeof audio === 'string') return audio;
  }
  return data.url || data.download_url || data.downloadUrl || data.video_url || data.videoUrl || data.direct_url || data.directUrl || data.play || data.hdplay || data.download || null;
}

export async function resolveNexrayDownload(path, url, { prefer = 'video', timeout = 60000 } = {}) {
  const r = await nexrayGet(path, { url }, timeout);
  if (!r) throw new Error('no result');
  const link = pickDownload(r, prefer);
  if (!link) throw new Error('no download link in result');
  await verifyLink(link);
  return { link, raw: r, title: r.title || r.name || '', provider: 'nexray' };
}
