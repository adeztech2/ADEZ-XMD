import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveTiktok, dlDownload } from '../../lib/downloaderChain.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  const { client, m, text, prefix } = context;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
  if (!text) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, `${legacyCard(`TikTok DL`, `Example: ${prefix}tiktok https://vt.tiktok.com/xxx`)}`);
  }
  if (!text.includes('tiktok.com')) return sendInteractive(client, m, legacyCard(`TikTok DL`, `That's not a TikTok link.`));
  try {
    const media = await resolveTiktok(text.trim());
    const buf = await dlDownload(media.link, { headers: media.referer ? { Referer: media.referer } : {} });
    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
    const cap = `${legacyCard(`TikTok DL`, `${(media.title || 'TikTok Video').slice(0, 100)}
👤 ${media.author || 'Unknown'}
⏱ ${media.duration || 'N/A'}
👁 ${media.views} views | ❤️ ${media.likes} likes`)}`;
    await client.sendMessage(m.chat, { video: buf, caption: cap, mimetype: 'video/mp4', gifPlayback: false });
  } catch (e) {
    console.error('tikdl error:', e);
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    sendInteractive(client, m, `${legacyCard(`TikTok DL`, `TikTok download failed.
The video might be private or the
service is down. Try again later.`)}`);
  }
};
