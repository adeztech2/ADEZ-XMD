// Audio effects/conversion with ffmpeg on replied audio/video.
import fs from 'node:fs';
import { ensureFfmpeg } from '../lib/binaries.js';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

const run = promisify(execFile);
const cmd = (name, description, execute) => ({
  name, category: 'Audio', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
async function quotedMedia(sock, msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  const quoted = ctx?.quotedMessage;
  if (!quoted) return null;
  if (!quoted.imageMessage && !quoted.videoMessage && !quoted.audioMessage && !quoted.stickerMessage && !quoted.documentMessage) return { buffer: null, quoted };
  const buffer = await downloadMediaMessage(
    { key: { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant }, message: quoted },
    'buffer', {}, { reuploadRequest: sock.updateMediaMessage });
  return { buffer, quoted };
}
async function ffmpeg(buffer, args, outExt = 'mp3') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adez-audio-'));
  const input = path.join(dir, 'in.media');
  const output = path.join(dir, `out.${outExt}`);
  try {
    fs.writeFileSync(input, buffer);
    await run(await ensureFfmpeg(), ['-y', '-i', input, ...args, output], { timeout: 120000 });
    const out = fs.readFileSync(output);
    if (!out.length) throw new Error('ffmpeg produced empty file');
    return out;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
async function needAudio(ctx, name) {
  const media = await quotedMedia(ctx.sock, ctx.msg);
  if (!media?.quoted?.audioMessage && !media?.quoted?.videoMessage) {
    throw new Error(`reply to audio/video with .${name}`);
  }
  return media;
}
const effect = (name, description, filter) => cmd(name, description, async (ctx) => {
  const media = await needAudio(ctx, name);
  const mp3 = await ffmpeg(media.buffer, ['-vn', '-af', filter(ctx), '-codec:a', 'libmp3lame', '-q:a', '4']);
  await ctx.sock.sendMessage(ctx.jid, { audio: mp3, mimetype: 'audio/mpeg' }, { quoted: ctx.msg });
});

export default [
  cmd('tomp3', 'Audio/video to MP3', async (ctx) => {
    const media = await needAudio(ctx, 'tomp3');
    const mp3 = await ffmpeg(media.buffer, ['-vn', '-codec:a', 'libmp3lame', '-q:a', '3']);
    await ctx.sock.sendMessage(ctx.jid, { audio: mp3, mimetype: 'audio/mpeg' }, { quoted: ctx.msg });
  }),
  cmd('tovn', 'Audio to voice note (opus)', async (ctx) => {
    const media = await needAudio(ctx, 'tovn');
    const opus = await ffmpeg(media.buffer, ['-vn', '-codec:a', 'libopus', '-b:a', '32k'], 'ogg');
    await ctx.sock.sendMessage(ctx.jid, { audio: opus, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: ctx.msg });
  }),
  effect('bass', 'Bass boost', () => 'bass=g=12:f=110:w=0.6'),
  effect('treble', 'Treble boost', () => 'treble=g=10:f=6000:w=0.6'),
  effect('deep', 'Deep voice', () => 'asetrate=44100*0.75,aresample=44100,atempo=1.1'),
  effect('chipmunk', 'Chipmunk voice', () => 'asetrate=44100*1.6,aresample=44100,atempo=0.85'),
  effect('robot', 'Robot voice', () => 'afftfilt=real=\'hypot(re,im)*sin(0)\':imag=\'hypot(re,im)*cos(0)\':win_size=512:overlap=0.75'),
  effect('nightcore', 'Nightcore effect', () => 'asetrate=44100*1.25,aresample=44100'),
  effect('slowed', 'Slowed + reverb', () => 'atempo=0.8,aecho=0.8:0.7:60:0.4'),
  effect('speedup', 'Speed up audio (.speedup 1.5)', (ctx) => {
    const rate = Math.min(3, Math.max(0.5, Number(ctx.args[0]) || 1.5));
    return `atempo=${rate}`;
  }),
  effect('areverse', 'Reverse audio', () => 'areverse'),
  effect('echo', 'Echo effect', () => 'aecho=0.8:0.9:1000:0.3'),
  effect('8d', '8D audio effect', () => 'apulsator=hz=0.125'),
  effect('volume', 'Change volume (.volume 2)', (ctx) => {
    const vol = Math.min(5, Math.max(0.1, Number(ctx.args[0]) || 2));
    return `volume=${vol}`;
  }),
  effect('normalize', 'Normalize loudness', () => 'loudnorm'),
  cmd('trim', 'Trim audio (.trim 0 10)', async (ctx) => {
    const media = await needAudio(ctx, 'trim');
    const start = Number(ctx.args[0]) || 0;
    const duration = Number(ctx.args[1]) || 10;
    const mp3 = await ffmpeg(media.buffer, ['-ss', String(start), '-t', String(duration), '-vn', '-codec:a', 'libmp3lame']);
    await ctx.sock.sendMessage(ctx.jid, { audio: mp3, mimetype: 'audio/mpeg' }, { quoted: ctx.msg });
  }),
  cmd('merge', 'Merge audio (needs 2 files)', async (ctx) => {
    const media = await quotedMedia(ctx.sock, ctx.msg);
    if (!media) return ctx.reply('❌ Reply to an audio file with .merge');
    throw new Error('merge needs two audio files, but WhatsApp reply gives only one. Send both as one file or use .trim/.tomp3 instead');
  }),
  cmd('mutevideo', 'Remove audio from video', async (ctx) => {
    const media = await quotedMedia(ctx.sock, ctx.msg);
    if (!media?.quoted?.videoMessage) return ctx.reply('❌ Reply to a video with .mutevideo');
    const mp4 = await ffmpeg(media.buffer, ['-c:v', 'copy', '-an'], 'mp4');
    await ctx.sock.sendMessage(ctx.jid, { video: mp4, mimetype: 'video/mp4' }, { quoted: ctx.msg });
  }),
  cmd('audioinfo', 'Audio duration/format info (ffprobe)', async (ctx) => {
    const media = await needAudio(ctx, 'audioinfo');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adez-info-'));
    const input = path.join(dir, 'in.media');
    try {
      fs.writeFileSync(input, media.buffer);
      const { stdout } = await run('ffprobe', ['-v', 'error', '-show_entries',
        'format=duration,size,bit_rate:stream=codec_name,sample_rate,channels',
        '-of', 'json', input], { timeout: 30000 });
      const data = JSON.parse(stdout);
      const stream = data.streams?.[0] || {};
      await ctx.reply(`🎵 *Audio info*\nCodec: ${stream.codec_name || '-'}\nDuration: ${Number(data.format?.duration || 0).toFixed(1)}s\nSize: ${(Number(data.format?.size || media.buffer.length) / 1024).toFixed(0)}KB\nSample rate: ${stream.sample_rate || '-'}Hz\nChannels: ${stream.channels || '-'}`);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }),
  cmd('shazam', 'Identify song (needs API key)', async (ctx) => {
    if (!process.env.AUDD_API_KEY && !process.env.SHAZAM_API_KEY) {
      throw new Error('shazam unavailable: add AUDD_API_KEY (audd.io) in Render env to enable song recognition');
    }
    const media = await needAudio(ctx, 'shazam');
    const form = new FormData();
    form.append('file', new Blob([media.buffer]), 'audio.mp3');
    form.append('api_token', process.env.AUDD_API_KEY || process.env.SHAZAM_API_KEY);
    const res = await fetch('https://api.audd.io/', { method: 'POST', body: form, signal: AbortSignal.timeout(60000) });
    const data = await res.json().catch(() => ({}));
    if (!data.result) throw new Error('song not recognised');
    await ctx.reply(`🎵 *${data.result.title}* — ${data.result.artist}${data.result.album ? `\nAlbum: ${data.result.album}` : ''}`);
  }),
];
