import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveTwitter, dlDownload } from '../../lib/downloaderChain.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  const { client, m, text, prefix } = context;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
  if (!text) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, `${legacyCard(`Twitter/X DL`, `Example: ${prefix}twitter https://x.com/user/status/xxxx`)}`);
  }
  if (!text.includes('twitter.com') && !text.includes('x.com') && !text.includes('t.co')) return sendInteractive(client, m, legacyCard(`Twitter/X DL`, `That's not a Twitter/X link.`));
  try {
    const media = await resolveTwitter(text.trim());
    const buf = await dlDownload(media.link);
    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
    await client.sendMessage(m.chat, {
      video: buf, mimetype: 'video/mp4',
      caption: `${legacyCard(`Twitter/X Video`, `${(media.title || '').slice(0, 80)}
Duration: ${media.duration || 'N/A'}
Quality: ${media.quality || 'HD'}`)}`
    });
  } catch (e) {
    console.error('twtdl error:', e);
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    sendInteractive(client, m, `${legacyCard(`Twitter/X DL`, `Twitter/X download failed.
The tweet might be private or deleted.
Try again later.`)}`);
  }
};
