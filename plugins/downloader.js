// Download commands: send the ACTUAL media file, never a link/thumbnail.
// Engine: yt-dlp (free, open source) + ffmpeg (free) MP3 conversion.
// Backup method: second yt-dlp run with different format/extractor args.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fetchPublic } from '../lib/net.js';
import { ensureYtdlp, ensureFfmpeg } from '../lib/binaries.js';

const run = promisify(execFile);
const MAX_MB = Number(process.env.DOWNLOAD_MAX_MB) || 50;
const MAX_MINUTES = Number(process.env.DOWNLOAD_MAX_MINUTES) || 15;
async function ytdlp(args, timeout = 180000) {
  const [bin, ffmpeg] = await Promise.all([ensureYtdlp(), ensureFfmpeg().catch(() => null)]);
  return run(bin, [...(ffmpeg ? ['--ffmpeg-location', ffmpeg] : []), '--no-playlist', '--no-warnings', ...args],
    { timeout, maxBuffer: 10 * 1024 * 1024 });
}

async function download(query, kind) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adez-dl-'));
  const target = /^https?:\/\//.test(query) ? query : `ytsearch1:${query}`;
  const clients = ['', 'android', 'ios', 'tv', 'web_safari'];
  const base = kind === 'audio'
    ? ['-x', '--audio-format', 'mp3', '--audio-quality', '5']
    : ['-f', 'bv*[height<=720]+ba/b[height<=720]/b', '--merge-output-format', 'mp4'];
  const attempts = [...clients.map((client) => [
    ...base,
    ...(client ? ['--extractor-args', `youtube:player_client=${client}`] : []),
  ]), [...base, '--no-check-certificates']];
  let lastError;
  for (let ai = 0; ai < attempts.length; ai++) {
    const attempt = attempts[ai];
    try {
      await ytdlp([
        '--retries', '3', '--fragment-retries', '3', '-N', '4',
        ...(process.env.YT_COOKIES_FILE ? ['--cookies', process.env.YT_COOKIES_FILE] : []),
        ...attempt,
        '--max-filesize', `${MAX_MB}M`,
        '--match-filter', `duration <= ${MAX_MINUTES * 60}`,
        '-o', path.join(dir, 'media.%(ext)s'),
        target,
      ]);
      const file = fs.readdirSync(dir)
        .map((f) => path.join(dir, f))
        .find((f) => fs.statSync(f).size > 0);
      if (!file) throw new Error('download produced no file (too long, too big, or unavailable)');
      const size = fs.statSync(file).size;
      if (size > MAX_MB * 1024 * 1024) throw new Error(`file too big (limit ${MAX_MB}MB)`);
      return { dir, file, size };
    } catch (error) {
      lastError = error;
      for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f), { force: true });
      const rawErr = String(error?.stderr || error?.message || '');
      if (/CERTIFICATE_VERIFY_FAILED|SSL/i.test(rawErr) && !attempt.includes('--no-check-certificates')) {
        attempts.splice(ai + 1, attempts.length, [...base, '--no-check-certificates']);
      }
      if (/sign in to confirm|not a bot|cookies/i.test(rawErr) && ai >= 2) break;
    }
  }
  fs.rmSync(dir, { recursive: true, force: true });
  const raw = String(lastError?.stderr || lastError?.stdout || lastError?.message || 'unknown error');
  const reason = /sign in|bot|cookies/i.test(raw)
    ? 'YouTube blocked this server IP (bot check). Set YT_COOKIES_FILE in Render env with exported YouTube cookies, or try again later'
    : raw.split('\n').filter(Boolean).at(-1)?.slice(0, 200);
  throw new Error(reason);
}

const command = (name, kind, usage) => ({
  name, category: 'Downloader', permission: 'user',
  description: usage,
  async execute({ sock, jid, msg, query, reply }) {
    if (!query) return reply(`❌ Usage: .${name} ${usage}`);
    await reply('⏳ Downloading...');
    let result;
    try {
      if (name.startsWith('tiktok') && /^https?:\/\//.test(query.trim())) {
        try {
          const api = await (await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(query.trim())}`,
            { signal: AbortSignal.timeout(30000) })).json();
          const mediaUrl = kind === 'audio' ? api?.data?.music : (api?.data?.play || api?.data?.wmplay);
          if (mediaUrl) {
            const { buffer } = await fetchPublic(mediaUrl, {}, MAX_MB * 1024 * 1024);
            if (kind === 'audio') await sock.sendMessage(jid, { audio: buffer, mimetype: 'audio/mpeg' }, { quoted: msg });
            else await sock.sendMessage(jid, { video: buffer, mimetype: 'video/mp4' }, { quoted: msg });
            return;
          }
        } catch { /* fall through to yt-dlp */ }
      }
      result = await download(query.trim(), kind);
      const buffer = fs.readFileSync(result.file);
      if (!buffer.length) throw new Error('downloaded file is empty');
      if (kind === 'audio') {
        await sock.sendMessage(jid, { audio: buffer, mimetype: 'audio/mpeg' }, { quoted: msg });
      } else {
        await sock.sendMessage(jid, { video: buffer, mimetype: 'video/mp4' }, { quoted: msg });
      }
    } catch (error) {
      await reply(`❌ Download failed: ${error.message}`);
    } finally {
      if (result?.dir) fs.rmSync(result.dir, { recursive: true, force: true });
    }
  },
});

const extra = (name, description, execute) => ({
  name, category: 'Downloader', permission: 'user', description,
  async execute(ctx) {
    try { await execute(ctx); }
    catch (e) { await ctx.reply(`❌ Download failed: ${e.message}`); }
  },
});

async function sendFile(ctx, buffer, fileName, mimetype) {
  if (!buffer?.length) throw new Error('empty file');
  if (buffer.length > MAX_MB * 1024 * 1024) throw new Error(`file too big (limit ${MAX_MB}MB)`);
  await ctx.sock.sendMessage(ctx.jid, { document: buffer, fileName, mimetype }, { quoted: ctx.msg });
}

export default [
  command('play', 'audio', '[song name or link]'),
  command('song', 'audio', '[song link]'),
  command('video', 'video', '[video name or link]'),
  command('ytmp3', 'audio', '[YouTube link or name]'),
  command('ytmp4', 'video', '[YouTube link or name]'),
  command('tiktok', 'video', '[tiktok link]'),
  command('tiktokaudio', 'audio', '[tiktok link]'),
  command('ig', 'video', '[instagram link]'),
  command('fb', 'video', '[facebook link]'),
  command('twitter', 'video', '[x/twitter link]'),
  command('pinterest', 'video', '[pinterest link]'),
  command('reddit', 'video', '[reddit link]'),
  command('soundcloud', 'audio', '[soundcloud link or name]'),
  extra('ytsearch', 'Search YouTube', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .ytsearch [query]');
    const { default: yts } = await import('yt-search');
    const result = await yts(query);
    const videos = result.videos.slice(0, 10);
    if (!videos.length) return reply(`❌ No results for "${query}"`);
    await reply(`🔍 *YouTube: ${query}*\n${videos.map((v, i) => `${i + 1}. ${v.title} (${v.timestamp})\n${v.url}`).join('\n')}`);
  }),
  extra('mediafire', 'MediaFire file', async (ctx) => {
    const url = ctx.query.trim();
    if (!url.includes('mediafire.com')) return ctx.reply('❌ Usage: .mediafire [mediafire link]');
    await ctx.reply('⏳ Downloading...');
    const page = await fetchPublic(url, {}, 5 * 1024 * 1024);
    const html = page.buffer.toString('utf8');
    const direct = html.match(/href="(https:\/\/download[^"]+)"/)?.[1];
    if (!direct) throw new Error('direct link not found (file may be removed)');
    const file = await fetchPublic(direct, {}, MAX_MB * 1024 * 1024);
    const name = decodeURIComponent(new URL(direct).pathname.split('/').at(-1) || 'file');
    await sendFile(ctx, file.buffer, name, file.type || 'application/octet-stream');
  }),
  extra('gdrive', 'Google Drive public file', async (ctx) => {
    const id = ctx.query.match(/\/d\/([\w-]+)/)?.[1] || ctx.query.match(/[?&]id=([\w-]+)/)?.[1];
    if (!id) return ctx.reply('❌ Usage: .gdrive [public drive link]');
    await ctx.reply('⏳ Downloading...');
    const file = await fetchPublic(`https://drive.google.com/uc?export=download&id=${id}`, {}, MAX_MB * 1024 * 1024);
    await sendFile(ctx, file.buffer, 'drive-file', file.type || 'application/octet-stream');
  }),
  extra('gitclone', 'Public repo as zip', async (ctx) => {
    const repo = ctx.query.trim().replace('https://github.com/', '').replace(/\.git$/, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return ctx.reply('❌ Usage: .gitclone owner/repo');
    await ctx.reply('⏳ Downloading...');
    const file = await fetchPublic(`https://api.github.com/repos/${repo}/zipball`, {}, MAX_MB * 1024 * 1024);
    await sendFile(ctx, file.buffer, `${repo.replace('/', '-')}.zip`, 'application/zip');
  }),
  extra('apk', 'APK from F-Droid (open source)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .apk [app name] (F-Droid open-source apps)');
    await ctx.reply('⏳ Searching F-Droid...');
    const known = { firefox: 'org.mozilla.fennec_fdroid', telegram: 'org.telegram.messenger', vlc: 'org.videolan.vlc', signal: 'org.thoughtcrime.securesms', termux: 'com.termux', obsidian: 'md.obsidian' };
    let pkgId = known[ctx.query.trim().toLowerCase()] || (/^[a-z][\w]*(\.[a-z][\w]*)+$/i.test(ctx.query.trim()) ? ctx.query.trim() : null);
    if (!pkgId) {
      const search = await fetchPublic(`https://search.f-droid.org/?q=${encodeURIComponent(ctx.query)}&lang=en`, {}, 5 * 1024 * 1024);
      pkgId = search.buffer.toString('utf8').match(/\/packages\/([a-zA-Z][\w.]+)\//)?.[1];
    }
    if (!pkgId) throw new Error(`"${ctx.query}" not found on F-Droid`);
    const page = await fetchPublic(`https://f-droid.org/en/packages/${pkgId}`, {}, 5 * 1024 * 1024);
    const apkName = page.buffer.toString('utf8').match(/repo\/([\w.-]+\.apk)/)?.[1];
    if (!apkName) throw new Error(`no APK download found for ${pkgId}`);
    const file = await fetchPublic(`https://f-droid.org/repo/${apkName}`, {}, MAX_MB * 1024 * 1024);
    await sendFile(ctx, file.buffer, apkName, 'application/vnd.android.package-archive');
  }),
  extra('img', 'Image search', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .img [query]');
    await ctx.reply('⏳ Searching...');
    const res = await fetch(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(ctx.query)}&page_size=5&license_type=all`,
      { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(30000) });
    if (!res.ok) {
      await new Promise((r) => setTimeout(r, 2500));
      const retry = await fetch(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(ctx.query)}&page_size=5`,
        { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(30000) });
      if (retry.ok) {
        var resultsRetry = (await retry.json()).results || [];
      } else {
        const wm = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(ctx.query)}%20filetype:bitmap&gsrnamespace=6&prop=imageinfo&iiprop=url&format=json&gsrlimit=5`,
          { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(30000) });
        const pages = wm.ok ? Object.values((await wm.json()).query?.pages || {}) : [];
        var resultsRetry = pages.map((pg) => ({ url: pg.imageinfo?.[0]?.url, title: pg.title })).filter((r) => r.url);
        if (!resultsRetry.length) {
          const ddgPage = await fetch(`https://duckduckgo.com/?q=${encodeURIComponent(ctx.query)}&iax=images&ia=images`,
            { headers: { 'User-Agent': 'Mozilla/5.0 ADEZ-XMD' }, signal: AbortSignal.timeout(30000) });
          const vqd = (await ddgPage.text()).match(/vqd=["']?([\w-]+)/)?.[1];
          if (vqd) {
            const ddg = await fetch(`https://duckduckgo.com/i.js?l=us-en&o=json&q=${encodeURIComponent(ctx.query)}&vqd=${vqd}`,
              { headers: { 'User-Agent': 'Mozilla/5.0 ADEZ-XMD', Referer: 'https://duckduckgo.com/' }, signal: AbortSignal.timeout(30000) });
            if (ddg.ok) {
              resultsRetry = ((await ddg.json()).results || []).slice(0, 5)
                .map((r) => ({ url: r.image, title: r.title })).filter((r) => r.url);
            }
          }
        }
        if (!resultsRetry.length) throw new Error(`image search busy (${retry.status}), try again in a minute`);
      }
    }
    const results = typeof resultsRetry !== 'undefined' ? resultsRetry : (await res.json()).results || [];
    for (const r of results) {
      const image = await fetchPublic(r.url, {}, 10 * 1024 * 1024).catch(() => null);
      if (image && image.type.startsWith('image/')) {
        return ctx.sock.sendMessage(ctx.jid, { image: image.buffer, caption: `🖼️ ${r.title || ctx.query}` }, { quoted: ctx.msg });
      }
    }
    throw new Error('no image result found');
  }),
  extra('url', 'File from direct link', async (ctx) => {
    const url = ctx.query.trim();
    if (!/^https?:\/\//.test(url)) return ctx.reply('❌ Usage: .url [direct file link]');
    await ctx.reply('⏳ Downloading...');
    const file = await fetchPublic(url, {}, MAX_MB * 1024 * 1024);
    const name = decodeURIComponent(new URL(file.url).pathname.split('/').at(-1) || 'file');
    if (file.type.startsWith('image/')) {
      return ctx.sock.sendMessage(ctx.jid, { image: file.buffer, caption: name }, { quoted: ctx.msg });
    }
    if (file.type.startsWith('audio/')) {
      return ctx.sock.sendMessage(ctx.jid, { audio: file.buffer, mimetype: file.type }, { quoted: ctx.msg });
    }
    if (file.type.startsWith('video/')) {
      return ctx.sock.sendMessage(ctx.jid, { video: file.buffer, mimetype: file.type }, { quoted: ctx.msg });
    }
    await sendFile(ctx, file.buffer, name, file.type || 'application/octet-stream');
  }),
];
