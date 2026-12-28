import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveInstagram, dlDownload } from '../../lib/downloaderChain.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  const { client, m, text } = context;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
  if (!text) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, legacyCard(`IGDL`, `Give me an Instagram link.`));
  }
  if (!text.includes('instagram.com')) return sendInteractive(client, m, legacyCard(`IGDL`, `That's not an Instagram link.`));
  try {
    const { media, title, username, likes, comment } = await resolveInstagram(text.trim());
    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
    for (const item of media.slice(0, 5)) {
      try {
        const buf = await dlDownload(item.url, { headers: { Referer: 'https://www.instagram.com/' }, minBytes: 1000 });
        const cap = `${legacyCard(`Instagram DL`, `${(title || 'Instagram Post').slice(0, 100)}
👤 @${username || 'unknown'}
❤️ ${likes ? Number(likes).toLocaleString() : 'N/A'} likes | 💬 ${comment ? Number(comment).toLocaleString() : 'N/A'} comments`)}`;
        if (item.type === 'mp4') {
          await client.sendMessage(m.chat, { video: buf, caption: cap, mimetype: 'video/mp4' });
        } else {
          await client.sendMessage(m.chat, { image: buf, caption: cap });
        }
      } catch {}
    }
  } catch (e) {
    console.error('igdl error:', e);
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    sendInteractive(client, m, `${legacyCard(`IGDL`, `Could not fetch that media right now. Please try again later.`)}`);
  }
};
