import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { config } from '../config.js';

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

export default [
  { name: 'sticker', aliases: ['s'], category: 'Tools', permission: 'user', description: 'Image to sticker (reply to image)',
    async execute({ sock, jid, msg, reply }) {
      try {
        const media = await quotedMedia(sock, msg);
        if (!media?.quoted?.imageMessage) return reply(`❌ Reply to an image with ${config.prefix}sticker`);
        const { default: sharp } = await import('sharp');
        const webp = await sharp(media.buffer).resize(512, 512, { fit: 'inside' }).webp().toBuffer();
        await sock.sendMessage(jid, { sticker: webp }, { quoted: msg });
      } catch (e) { await reply(`❌ Sticker failed: ${e.message}`); }
    } },
  { name: 'toimg', category: 'Tools', permission: 'user', description: 'Sticker to image (reply to sticker)',
    async execute({ sock, jid, msg, reply }) {
      try {
        const media = await quotedMedia(sock, msg);
        if (!media?.quoted?.stickerMessage) return reply(`❌ Reply to a sticker with ${config.prefix}toimg`);
        const { default: sharp } = await import('sharp');
        const png = await sharp(media.buffer).png().toBuffer();
        await sock.sendMessage(jid, { image: png }, { quoted: msg });
      } catch (e) { await reply(`❌ To image failed: ${e.message}`); }
    } },
  { name: 'translate', aliases: ['tr'], category: 'Tools', permission: 'user', description: 'Translate text (.translate es hello)',
    async execute({ args, query, reply }) {
      const lang = (args[0] || '').toLowerCase();
      const text = args.slice(1).join(' ');
      if (!lang || !text) return reply(`❌ Usage: ${config.prefix}translate [lang] [text] e.g. .translate sw hello`);
      try {
        const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${lang}&dt=t&q=${encodeURIComponent(text)}`,
          { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0' } });
        const data = await res.json();
        const out = data?.[0]?.map((s) => s[0]).join('');
        if (!out) throw new Error('no translation returned');
        await reply(`🌐 ${out}`);
      } catch (e) { await reply(`❌ Translate failed: ${e.message}`); }
    } },
  { name: 'weather', category: 'Tools', permission: 'user', description: 'Weather by city (Open-Meteo, free)',
    async execute({ query, reply }) {
      if (!query) return reply(`❌ Usage: ${config.prefix}weather [city]`);
      try {
        const geo = await (await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1`,
          { signal: AbortSignal.timeout(20000) })).json();
        const place = geo.results?.[0];
        if (!place) return reply(`❌ City not found: ${query}`);
        const wx = await (await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m`,
          { signal: AbortSignal.timeout(20000) })).json();
        const c = wx.current;
        await reply(`🌤️ *${place.name}, ${place.country}*\n🌡️ ${c.temperature_2m}°C\n💧 Humidity: ${c.relative_humidity_2m}%\n💨 Wind: ${c.wind_speed_10m} km/h`);
      } catch (e) { await reply(`❌ Weather failed: ${e.message}`); }
    } },
];
