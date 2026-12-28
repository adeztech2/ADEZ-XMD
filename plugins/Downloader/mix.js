import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
const exec = promisify(execFile);
const API = 'https://api-v2.hearthis.at';

async function getJSON(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`hearthis error ${res.status}`);
  return res.json();
}
const format = t => ({
  title: t.title,
  artist: t.user?.username || 'Unknown',
  minutes: Math.round(Number(t.duration) / 60),
  link: t.permalink_url,
  canDownload: String(t.downloadable) === '1' && Boolean(t.download_url),
  downloadUrl: t.download_url
});
async function searchMixes(query, count = 10) {
  const params = new URLSearchParams({ t: query, page: '1', count: String(count) });
  const data = await getJSON(`${API}/search?${params}`);
  return Array.isArray(data) ? data.map(format) : [];
}
async function getMix(link) {
  const url = new URL(link);
  if (url.hostname.replace('www.', '') !== 'hearthis.at') throw new Error('Not a hearthis.at link');
  const data = await getJSON(API + url.pathname);
  if (!data.title) throw new Error('Mix not found');
  return format(data);
}
async function compress(buf) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mixc-'));
  try {
    const input = path.join(dir, 'in.mp3');
    const output = path.join(dir, 'out.mp3');
    fs.writeFileSync(input, buf);
    // 64k mono keeps long mixes under WhatsApp document limits
    await exec('ffmpeg', ['-y', '-v', 'error', '-i', input, '-vn', '-ac', '1', '-b:a', '64k', output],
      { timeout: 300000 });
    return fs.readFileSync(output);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
async function downloadMix(link) {
  const mix = await getMix(link);
  if (mix.canDownload) {
    const res = await fetch(mix.downloadUrl, { signal: AbortSignal.timeout(300000) });
    if (!res.ok) throw new Error(`Download failed ${res.status}`);
    let buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 60 * 1024 * 1024) buf = await compress(buf);
    return { buf, title: mix.title, document: buf.length > 16 * 1024 * 1024 };
  }
  // Fallback yt-dlp for non-downloadable mixes
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mix-'));
  try {
    let bin = '/app/database/bin/yt-dlp';
    if (!fs.existsSync(bin)) {
      bin = path.join(os.tmpdir(), 'yt-dlp');
      if (!fs.existsSync(bin)) {
        const r = await fetch('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux',
          { signal: AbortSignal.timeout(120000) });
        if (!r.ok) throw new Error('yt-dlp download failed');
        fs.writeFileSync(bin, Buffer.from(await r.arrayBuffer()), { mode: 0o755 });
      }
    }
    await exec(bin, ['--no-warnings', '--no-check-certificates', '--no-playlist', '-x',
      '--audio-format', 'mp3', '--max-filesize', '60M',
      '-o', path.join(dir, 'mix.%(ext)s'), '--', link],
      { timeout: 300000, maxBuffer: 16 * 1024 * 1024 });
    const file = fs.readdirSync(dir).map(f => path.join(dir, f))
      .find(f => /\.(mp3|m4a|opus)$/i.test(f));
    if (!file) throw new Error('downloaded file not found');
    let buf = fs.readFileSync(file);
    if (buf.length > 60 * 1024 * 1024) buf = await compress(buf);
    return { buf, title: mix.title, document: buf.length > 16 * 1024 * 1024 };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export default {
  name: 'mix',
  aliases: ['hearthis', 'djmix'],
  description: 'Search/download mixes from hearthis.at',
  run: async (context) => {
    const { client, m, text, prefix } = context;
    if (!text) {
      return client.sendMessage(m.chat, {
        text: `🎧 *MIX — hearthis.at*\n\nSearch: ${prefix}mix amapiano mix\nDownload: ${prefix}mix https://hearthis.at/artist/mix-name/`
      }, { quoted: m });
    }
    const linkMatch = text.match(/https?:\/\/(?:www\.)?hearthis\.at\/[^\s]+/i);
    try {
      if (linkMatch) {
        await client.sendMessage(m.chat, { text: '⬇️ Downloading mix, wait...' }, { quoted: m });
        const { buf, title, document } = await downloadMix(linkMatch[0]);
        const fileName = `${title.replace(/[^\w\- ]+/g, '').slice(0, 60) || 'mix'}.mp3`;
        if (document) {
          await client.sendMessage(m.chat, {
            document: buf, mimetype: 'audio/mpeg', fileName,
            caption: `🎧 ${title}`
          }, { quoted: m });
        } else {
          await client.sendMessage(m.chat, {
            audio: buf, mimetype: 'audio/mpeg', fileName
          }, { quoted: m });
        }
      } else {
        const results = await searchMixes(text);
        if (!results.length) throw new Error(`no mixes found for "${text}"`);
        const list = results.map((r, i) =>
          `${i + 1}. *${r.title}* - ${r.artist} (${r.minutes} min)\n${r.link}\nDownload: ${r.canDownload ? 'yes ✅' : 'no'}`).join('\n\n');
        await client.sendMessage(m.chat, {
          text: `🎧 *Mixes for "${text}" — hearthis.at*\n\n${list}\n\nDownload: ${prefix}mix <link>`
        }, { quoted: m });
      }
    } catch (e) {
      await client.sendMessage(m.chat, { text: `❌ Mix failed: ${e.message}` }, { quoted: m });
    }
  }
};
