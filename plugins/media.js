// Media editing with sharp + ffmpeg on replied image/video/sticker.
import fs from 'node:fs';
import { ensureFfmpeg } from '../lib/binaries.js';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { downloadMediaMessage } from '@whiskeysockets/baileys';

const run = promisify(execFile);
const cmd = (name, description, execute) => ({
  name, category: 'Media', permission: 'user', description,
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
async function needImage(ctx, name) {
  const media = await quotedMedia(ctx.sock, ctx.msg);
  if (!media?.quoted?.imageMessage && !media?.quoted?.stickerMessage) {
    throw new Error(`reply to an image with .${name}`);
  }
  return media.buffer;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
async function sendImage(ctx, buffer, caption) {
  await ctx.sock.sendMessage(ctx.jid, { image: buffer, caption }, { quoted: ctx.msg });
}
async function ffmpegConvert(buffer, inExt, outExt, args) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adez-media-'));
  const input = path.join(dir, `in.${inExt}`);
  const output = path.join(dir, `out.${outExt}`);
  try {
    fs.writeFileSync(input, buffer);
    await run(await ensureFfmpeg(), ['-y', '-i', input, ...args, output], { timeout: 120000 });
    const out = fs.readFileSync(output);
    if (!out.length) throw new Error('ffmpeg produced empty file');
    return out;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const sharpEdit = (name, description, edit) => cmd(name, description, async (ctx) => {
  const buffer = await needImage(ctx, name);
  const { default: sharp } = await import('sharp');
  await sendImage(ctx, await edit(sharp(buffer), ctx), `🖼️ ${name}`);
});

export default [
  cmd('take', 'Sticker with pack name (.take Pack | Author)', async (ctx) => {
    const buffer = await needImage(ctx, 'take');
    const [pack = 'ADEZ XMD', author = 'Arnold Adez'] = ctx.query.split('|').map((s) => s.trim());
    const { default: sharp } = await import('sharp');
    const webp = await sharp(buffer).resize(512, 512, { fit: 'inside' }).webp().toBuffer();
    await ctx.sock.sendMessage(ctx.jid, { sticker: webp }, { quoted: ctx.msg });
    await ctx.reply(`✅ Sticker taken — pack: ${pack}, author: ${author}`);
  }),
  sharpEdit('crop', 'Square crop image', async (img) => {
    const meta = await img.metadata();
    const size = Math.min(meta.width, meta.height);
    return img.extract({ left: Math.floor((meta.width - size) / 2), top: Math.floor((meta.height - size) / 2), width: size, height: size }).jpeg().toBuffer();
  }),
  sharpEdit('circle', 'Circle crop image', async (img) => {
    const size = 512;
    const mask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="white"/></svg>`);
    return img.resize(size, size, { fit: 'cover' }).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  }),
  sharpEdit('rounded', 'Rounded corners image', async (img) => {
    const size = 512;
    const mask = Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="80" fill="white"/></svg>`);
    return img.resize(size, size, { fit: 'cover' }).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  }),
  cmd('ttp', 'Text to picture sticker', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .ttp [text]');
    const { default: sharp } = await import('sharp');
    const svg = `<svg width="512" height="512"><rect width="512" height="512" fill="#111827"/><text x="50%" y="50%" font-size="42" fill="white" font-family="sans-serif" font-weight="bold" text-anchor="middle">${esc(ctx.query.slice(0, 60))}</text></svg>`;
    const webp = await sharp(Buffer.from(svg)).webp().toBuffer();
    await ctx.sock.sendMessage(ctx.jid, { sticker: webp }, { quoted: ctx.msg });
  }),
  cmd('attp', 'Animated-style text sticker (GIF)', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .attp [text]');
    const { default: sharp } = await import('sharp');
    const frames = ['#7c3aed', '#0ea5e9', '#ec4899'].map((color) =>
      `<svg width="512" height="512"><rect width="512" height="512" fill="#111827"/><text x="50%" y="50%" font-size="42" fill="${color}" font-family="sans-serif" font-weight="bold" text-anchor="middle">${esc(ctx.query.slice(0, 60))}</text></svg>`);
    const pngs = await Promise.all(frames.map((svg) => sharp(Buffer.from(svg)).png().toBuffer()));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'adez-attp-'));
    try {
      pngs.forEach((png, i) => fs.writeFileSync(path.join(dir, `f${i}.png`), png));
      await run(await ensureFfmpeg(), ['-y', '-framerate', '2', '-i', path.join(dir, 'f%d.png'), '-loop', '0', path.join(dir, 'out.gif')], { timeout: 60000 });
      const gif = fs.readFileSync(path.join(dir, 'out.gif'));
      await ctx.sock.sendMessage(ctx.jid, { video: gif, gifPlayback: true, caption: ctx.query }, { quoted: ctx.msg });
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }),
  cmd('quotly', 'Quote card from replied text', async (ctx) => {
    const quoted = ctx.msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const text = quoted?.conversation || quoted?.extendedTextMessage?.text || ctx.query;
    if (!text) return ctx.reply('❌ Reply to a message with .quotly');
    const { default: sharp } = await import('sharp');
    const lines = text.slice(0, 180).match(/.{1,28}(\s|$)/g) || [text];
    const svg = `<svg width="800" height="500"><rect width="800" height="500" fill="#0b1026"/><text x="60" y="120" font-size="60" fill="#7c3aed">"</text>${lines.map((line, i) => `<text x="60" y="${190 + i * 44}" font-size="34" fill="white" font-family="sans-serif">${esc(line.trim())}</text>`).join('')}<text x="60" y="450" font-size="24" fill="#38bdf8">— ADEZ XMD</text></svg>`;
    await sendImage(ctx, await sharp(Buffer.from(svg)).jpeg().toBuffer(), '💬 Quote');
  }),
  cmd('smeme', 'Meme text on image (.smeme top | bottom)', async (ctx) => {
    const buffer = await needImage(ctx, 'smeme');
    const [top = '', bottom = ''] = ctx.query.split('|').map((s) => s.trim().toUpperCase());
    if (!top && !bottom) return ctx.reply('❌ Usage: reply to image with .smeme TOP | BOTTOM');
    const { default: sharp } = await import('sharp');
    const base = sharp(buffer).resize(800, 800, { fit: 'inside' });
    const meta = await base.metadata();
    const w = meta.width || 800; const h = meta.height || 800;
    const textSvg = (text, y) => text
      ? `<text x="50%" y="${y}" font-size="52" fill="white" stroke="black" stroke-width="3" font-family="sans-serif" font-weight="bold" text-anchor="middle">${esc(text.slice(0, 40))}</text>` : '';
    const svg = `<svg width="${w}" height="${h}">${textSvg(top, 70)}${textSvg(bottom, h - 30)}</svg>`;
    await sendImage(ctx, await base.composite([{ input: Buffer.from(svg) }]).jpeg().toBuffer(), '😂 Meme');
  }),
  cmd('togif', 'Video to GIF', async (ctx) => {
    const media = await quotedMedia(ctx.sock, ctx.msg);
    if (!media?.quoted?.videoMessage) return ctx.reply('❌ Reply to a video with .togif');
    const gif = await ffmpegConvert(media.buffer, 'mp4', 'gif',
      ['-vf', 'fps=10,scale=480:-1:flags=lanczos', '-t', '10']);
    await ctx.sock.sendMessage(ctx.jid, { video: gif, gifPlayback: true, caption: '🎞️ GIF' }, { quoted: ctx.msg });
  }),
  cmd('tomp4', 'Video/sticker to MP4', async (ctx) => {
    const media = await quotedMedia(ctx.sock, ctx.msg);
    if (!media?.quoted?.videoMessage && !media?.quoted?.stickerMessage) {
      return ctx.reply('❌ Reply to a video/sticker with .tomp4');
    }
    const ext = media.quoted.videoMessage ? 'mp4' : 'webp';
    const mp4 = await ffmpegConvert(media.buffer, ext, 'mp4',
      ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']);
    await ctx.sock.sendMessage(ctx.jid, { video: mp4, mimetype: 'video/mp4' }, { quoted: ctx.msg });
  }),
  cmd('emoji', 'Emoji to sticker (.emoji 🔥)', async (ctx) => {
    const emoji = ctx.query.match(/\p{Extended_Pictographic}/u)?.[0];
    if (!emoji) return ctx.reply('❌ Usage: .emoji 🔥');
    const { default: sharp } = await import('sharp');
    const svg = `<svg width="512" height="512"><text x="50%" y="68%" font-size="380" text-anchor="middle">${emoji}</text></svg>`;
    const webp = await sharp(Buffer.from(svg)).webp().toBuffer();
    await ctx.sock.sendMessage(ctx.jid, { sticker: webp }, { quoted: ctx.msg });
  }),
  sharpEdit('caption', 'Add caption text to image', async (img, ctx) => {
    if (!ctx.query) throw new Error('usage: reply to image with .caption [text]');
    const base = img.resize(800, 800, { fit: 'inside' });
    const meta = await base.metadata();
    const svg = `<svg width="${meta.width}" height="${meta.height}"><rect y="${meta.height - 70}" width="${meta.width}" height="70" fill="black" fill-opacity="0.6"/><text x="50%" y="${meta.height - 25}" font-size="34" fill="white" font-family="sans-serif" text-anchor="middle">${esc(ctx.query.slice(0, 50))}</text></svg>`;
    return base.composite([{ input: Buffer.from(svg) }]).jpeg().toBuffer();
  }),
  sharpEdit('resize', 'Resize image (.resize 512)', async (img, ctx) => {
    const size = Math.min(2048, Math.max(64, Number(ctx.args[0]) || 512));
    return img.resize(size, size, { fit: 'inside' }).jpeg().toBuffer();
  }),
  sharpEdit('compress', 'Compress image', async (img) => img.resize(1024, 1024, { fit: 'inside' }).jpeg({ quality: 45 }).toBuffer()),
  sharpEdit('rotate', 'Rotate image (.rotate 90)', async (img, ctx) => img.rotate(Number(ctx.args[0]) || 90).jpeg().toBuffer()),
  sharpEdit('flip', 'Flip image vertically', async (img) => img.flip().jpeg().toBuffer()),
  sharpEdit('blur', 'Blur image', async (img) => img.blur(8).jpeg().toBuffer()),
  sharpEdit('grayscale', 'Black and white image', async (img) => img.grayscale().jpeg().toBuffer()),
  sharpEdit('invert', 'Invert image colors', async (img) => img.negate().jpeg().toBuffer()),
  sharpEdit('enhance', 'Enhance image sharpness/contrast', async (img) =>
    img.normalize().sharpen().modulate({ saturation: 1.2 }).jpeg({ quality: 92 }).toBuffer()),
];
