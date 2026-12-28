import crypto from 'node:crypto';
import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { fetchPublic } from '../lib/net.js';
import { settings } from '../lib/settings.js';

const cmd = (name, description, execute) => ({
  name, category: 'Tools', permission: 'user', description,
  async execute(ctx) { try { await execute(ctx); } catch (e) { await ctx.reply(`❌ ${name} failed: ${e.message}`); } },
});
async function quotedBuffer(sock, msg) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (!ctx?.quotedMessage) return null;
  if (!ctx.quotedMessage.imageMessage && !ctx.quotedMessage.videoMessage && !ctx.quotedMessage.audioMessage && !ctx.quotedMessage.stickerMessage && !ctx.quotedMessage.documentMessage) return { buffer: null, quoted: ctx.quotedMessage };
  const buffer = await downloadMediaMessage(
    { key: { remoteJid: msg.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage },
    'buffer', {}, { reuploadRequest: sock.updateMediaMessage });
  return { buffer, quoted: ctx.quotedMessage };
}

export default [
  cmd('calc', 'Calculator', async ({ query, reply }) => {
    if (!query || !/^[\d+\-*/().%\s^]+$/.test(query)) return reply('❌ Usage: .calc 2+3*4');
    const result = Function(`"use strict"; return (${query.replace(/\^/g, '**')})`)();
    if (!Number.isFinite(result)) throw new Error('invalid calculation');
    await reply(`🧮 ${query} = *${result}*`);
  }),
  cmd('qr', 'Make QR code', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .qr [text or link]');
    const image = await fetchPublic(
      `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(ctx.query)}`,
      {}, 5 * 1024 * 1024);
    await ctx.sock.sendMessage(ctx.jid, { image: image.buffer, caption: `🔳 QR: ${ctx.query}` }, { quoted: ctx.msg });
  }),
  cmd('readqr', 'Read QR from replied image', async (ctx) => {
    const media = await quotedBuffer(ctx.sock, ctx.msg);
    if (!media?.quoted?.imageMessage) return ctx.reply('❌ Reply to a QR image with .readqr');
    const { default: sharp } = await import('sharp');
    const { data, info } = await sharp(media.buffer).ensureAlpha().raw()
      .toBuffer({ resolveWithObject: true });
    const { default: jsQR } = await import('jsqr');
    const code = jsQR(new Uint8ClampedArray(data), info.width, info.height);
    if (!code) throw new Error('no QR code found in image');
    await ctx.reply(`🔳 QR content: ${code.data}`);
  }),
  cmd('shorten', 'Shorten URL (is.gd free)', async ({ query, reply }) => {
    if (!/^https?:\/\//.test(query)) return reply('❌ Usage: .shorten [link]');
    const res = await fetchPublic(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(query)}`, {}, 1024 * 1024);
    await reply(`🔗 ${res.buffer.toString('utf8').trim()}`);
  }),
  cmd('unshorten', 'Expand short URL', async ({ query, reply }) => {
    if (!/^https?:\/\//.test(query)) return reply('❌ Usage: .unshorten [link]');
    const res = await fetchPublic(query, {}, 1024 * 1024).catch((e) => { throw e; });
    await reply(`🔗 Final link: ${res.url}`);
  }),
  cmd('time', 'Time in a city/timezone', async ({ query, reply }) => {
    const tz = query.trim() || 'Africa/Nairobi';
    try {
      const text = new Date().toLocaleString('en-GB', { timeZone: tz, dateStyle: 'full', timeStyle: 'medium' });
      await reply(`🕐 ${tz}: ${text}`);
    } catch { throw new Error('unknown timezone, e.g. .time Africa/Nairobi'); }
  }),
  cmd('currency', 'Convert currency (.currency 100 USD KES)', async ({ args, reply }) => {
    const amount = Number(args[0]); const from = (args[1] || '').toUpperCase(); const to = (args[2] || '').toUpperCase();
    if (!amount || !from || !to) return reply('❌ Usage: .currency 100 USD KES');
    const data = await (await fetch(`https://open.er-api.com/v6/latest/${from}`,
      { signal: AbortSignal.timeout(20000) })).json();
    const rate = data.rates?.[to];
    if (!rate) throw new Error(`unknown currency ${from}/${to}`);
    await reply(`💱 ${amount} ${from} = *${(amount * rate).toFixed(2)} ${to}* (rate ${rate})`);
  }),
  cmd('unit', 'Unit convert (.unit 10 km mi)', async ({ args, reply }) => {
    const value = Number(args[0]); const from = (args[1] || '').toLowerCase(); const to = (args[2] || '').toLowerCase();
    const factors = { km: 1000, m: 1, cm: 0.01, mi: 1609.34, ft: 0.3048, kg: 1, g: 0.001, lb: 0.4536 };
    if (!value || !factors[from] || !factors[to]) return reply('❌ Usage: .unit 10 km mi (km,m,cm,mi,ft,kg,g,lb)');
    await reply(`📐 ${value} ${from} = *${(value * factors[from] / factors[to]).toFixed(4)} ${to}*`);
  }),
  cmd('password', 'Generate strong password', async ({ args, reply }) => {
    const length = Math.min(64, Math.max(8, Number(args[0]) || 16));
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
    const password = [...crypto.randomBytes(length)].map((b) => chars[b % chars.length]).join('');
    await reply(`🔐 \`${password}\``);
  }),
  cmd('remind', 'Reminder (.remind 10m text)', async (ctx) => {
    const match = ctx.query.match(/^(\d+)(s|m|h)\s+(.+)$/);
    if (!match) return ctx.reply('❌ Usage: .remind 10m Drink water');
    const ms = Number(match[1]) * { s: 1000, m: 60000, h: 3600000 }[match[2]];
    if (ms > 24 * 3600000) throw new Error('max reminder is 24h');
    setTimeout(() => {
      ctx.sock.sendMessage(ctx.jid, { text: `⏰ Reminder: ${match[3]}` }).catch(() => {});
    }, ms).unref?.();
    await ctx.reply(`✅ Reminder set for ${match[1]}${match[2]}: ${match[3]}`);
  }),
  cmd('note', 'Save/list notes (.note add text, .note list)', async (ctx) => {
    const key = `notes:${ctx.sender.split('@')[0]}`;
    const notes = settings.get(key, []) || [];
    if (ctx.args[0] === 'add' && ctx.args.length > 1) {
      notes.push(ctx.args.slice(1).join(' '));
      await settings.set(key, notes);
      return ctx.reply(`✅ Note saved (${notes.length} total)`);
    }
    if (ctx.args[0] === 'clear') {
      await settings.set(key, []);
      return ctx.reply('✅ Notes cleared');
    }
    await ctx.reply(notes.length
      ? `📝 *Your notes*\n${notes.map((n, i) => `${i + 1}. ${n}`).join('\n')}`
      : '📝 No notes. Use .note add [text]');
  }),
  cmd('define', 'Dictionary definition', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .define [word]');
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(query.trim())}`,
      { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`word not found: ${query}`);
    const data = await res.json();
    const meaning = data[0]?.meanings?.[0];
    await reply(`📖 *${data[0].word}* (${meaning?.partOfSpeech || ''})\n${meaning?.definitions?.[0]?.definition || ''}`);
  }),
  cmd('wiki', 'Wikipedia summary', async ({ query, reply }) => {
    if (!query) return reply('❌ Usage: .wiki [topic]');
    const get = async (title) => {
      const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
        { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(20000) });
      return r.ok ? r.json() : null;
    };
    let data = await get(query.trim());
    if (!data?.extract) {
      const search = await (await fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json`,
        { headers: { 'User-Agent': 'ADEZ-XMD' }, signal: AbortSignal.timeout(20000) })).json().catch(() => null);
      const title = search?.query?.search?.[0]?.title;
      if (title) data = await get(title);
    }
    if (!data?.extract) throw new Error(`no Wikipedia page for ${query}`);
    await reply(`📚 *${data.title}*\n${data.extract?.slice(0, 1000) || ''}\n${data.content_urls?.desktop?.page || ''}`);
  }),
  cmd('news', 'Latest headlines', async ({ query, reply }) => {
    const topic = query.trim() || 'Kenya';
    const res = await fetchPublic(
      `https://news.google.com/rss/search?q=${encodeURIComponent(topic)}&hl=en&gl=KE&ceid=KE:en`,
      {}, 5 * 1024 * 1024);
    const titles = [...res.buffer.toString('utf8').matchAll(/<item>.*?<title>(.*?)<\/title>/gs)]
      .slice(0, 8).map((m) => m[1].replace(/<!\[CDATA\[|\]\]>/g, ''));
    if (!titles.length) throw new Error('no news found');
    await reply(`📰 *News: ${topic}*\n${titles.map((t, i) => `${i + 1}. ${t}`).join('\n')}`);
  }),
  cmd('tts', 'Text to speech audio', async (ctx) => {
    if (!ctx.query) return ctx.reply('❌ Usage: .tts [text]');
    const audio = await fetchPublic(
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(ctx.query.slice(0, 200))}`,
      {}, 10 * 1024 * 1024);
    await ctx.sock.sendMessage(ctx.jid, { audio: audio.buffer, mimetype: 'audio/mpeg' }, { quoted: ctx.msg });
  }),
  cmd('removebg', 'Remove image background (remove.bg key)', async (ctx) => {
    if (!process.env.REMOVEBG_API_KEY) throw new Error('removebg unavailable: REMOVEBG_API_KEY not set in Render');
    const media = await quotedBuffer(ctx.sock, ctx.msg);
    if (!media?.quoted?.imageMessage) return ctx.reply('❌ Reply to an image with .removebg');
    const form = new FormData();
    form.append('image_file', new Blob([media.buffer]), 'image.jpg');
    form.append('size', 'auto');
    const res = await fetch('https://api.remove.bg/v1.0/removebg', {
      method: 'POST', headers: { 'X-Api-Key': process.env.REMOVEBG_API_KEY },
      body: form, signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) throw new Error(`remove.bg ${res.status}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    await ctx.sock.sendMessage(ctx.jid, { image: buffer, caption: '✂️ Background removed' }, { quoted: ctx.msg });
  }),
  cmd('ocr', 'Image to text (OCR.space free)', async (ctx) => {
    const media = await quotedBuffer(ctx.sock, ctx.msg);
    if (!media?.quoted?.imageMessage) return ctx.reply('❌ Reply to an image with .ocr');
    const form = new FormData();
    form.append('file', new Blob([media.buffer]), 'image.jpg');
    form.append('apikey', process.env.OCR_API_KEY || 'helloworld');
    const res = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST', body: form, signal: AbortSignal.timeout(60000),
    });
    const data = await res.json().catch(() => ({}));
    const text = data.ParsedResults?.[0]?.ParsedText?.trim();
    if (!text) throw new Error(data.ErrorMessage?.[0] || 'no text found in image');
    await ctx.reply(`🔤 ${text.slice(0, 3000)}`);
  }),
];
