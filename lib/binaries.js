// Ensures yt-dlp + ffmpeg exist even on native Node hosts (Render without Docker).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const cache = {};
async function works(bin, args = ['--version']) {
  try { await run(bin, args, { timeout: 15000 }); return true; } catch { return false; }
}
export async function ensureYtdlp() {
  if (cache.ytdlp) return cache.ytdlp;
  const candidates = [process.env.YTDLP_PATH, 'yt-dlp', '/usr/local/bin/yt-dlp'].filter(Boolean);
  for (const c of candidates) if (await works(c)) return (cache.ytdlp = c);
  const dest = path.join(os.tmpdir(), 'adez-yt-dlp');
  if (!fs.existsSync(dest) || !(await works(dest))) {
    const res = await fetch('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux',
      { signal: AbortSignal.timeout(120000) });
    if (!res.ok) throw new Error(`could not download yt-dlp (${res.status})`);
    fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()), { mode: 0o755 });
  }
  if (!(await works(dest))) throw new Error('yt-dlp binary not runnable on this server');
  return (cache.ytdlp = dest);
}
export async function ensureFfmpeg() {
  if (cache.ffmpeg) return cache.ffmpeg;
  const candidates = [process.env.FFMPEG_PATH, 'ffmpeg', '/usr/bin/ffmpeg'].filter(Boolean);
  for (const c of candidates) {
    if (await works(c, ['-version'])) {
      // yt-dlp needs an absolute path for --ffmpeg-location
      if (c.includes('/')) return (cache.ffmpeg = c);
      for (const dir of (process.env.PATH || '').split(':')) {
        const full = path.join(dir, c);
        if (fs.existsSync(full)) return (cache.ffmpeg = full);
      }
      return (cache.ffmpeg = c);
    }
  }
  try {
    const mod = await import('ffmpeg-static');
    const bin = mod.default;
    if (bin && fs.existsSync(bin) && await works(bin, ['-version'])) return (cache.ffmpeg = bin);
  } catch {}
  throw new Error('ffmpeg not available on this server');
}
