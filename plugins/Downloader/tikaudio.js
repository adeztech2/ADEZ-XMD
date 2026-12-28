import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveTiktok, dlDownload } from '../../lib/downloaderChain.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  const { client, m, text, prefix } = context;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
  if (!text) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, `${legacyCard(`TikTok Audio`, `Example: ${prefix}tikaudio https://vt.tiktok.com/xxx`)}`);
  }
  if (!text.includes('tiktok.com')) return sendInteractive(client, m, legacyCard(`TikTok Audio`, `That's not a TikTok link.`));
  try {
    const media = await resolveTiktok(text.trim());
    if (!media.music) throw new Error('No audio URL found');
    const buf = await dlDownload(media.music, { headers: media.referer ? { Referer: media.referer } : {} });
    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
    await client.sendMessage(m.chat, {
      audio: buf,
      mimetype: 'audio/mpeg',
      ptt: false,
      fileName: `${(media.musicTitle || media.title || 'tiktok-audio').slice(0, 60)}.mp3`
    });
    await sendInteractive(client, m, `${legacyCard(`TikTok Audio`, `🎵 ${(media.musicTitle || media.title || 'N/A').slice(0, 80)}
👤 ${media.author || 'N/A'}
⏱ ${media.duration || 'N/A'}`)}`);
  } catch (e) {
    console.error('tikaudio error:', e);
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    sendInteractive(client, m, `${legacyCard(`TikTok Audio`, `Could not fetch that media right now. Please try again later.`)}`);
  }
};
