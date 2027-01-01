import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveAppleMusic, mediaBuffer } from '../../lib/downloaderChain.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  const { client, m, text, prefix } = context;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
  const fmt = (msg) => `${legacyCard(`APPLE MUSIC`, `${msg}`)}`;
  if (!text) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, fmt(`Example: ${prefix}applemusic https://music.apple.com/us/song/...`));
  }
  if (!text.includes('music.apple.com')) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, fmt("That's not an Apple Music link."));
  }
  try {
    const media = await resolveAppleMusic(text.trim());
    const buf = await mediaBuffer(media);
    const title = media.title || media.raw?.name || 'Apple Music';
    await client.sendMessage(m.chat, { audio: buf, mimetype: 'audio/mpeg', ptt: false, fileName: `${title.slice(0, 60)}.mp3` });
    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
  } catch (e) {
    console.error('applemusic error:', e);
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    sendInteractive(client, m, fmt('Could not fetch that track right now. Try another Apple Music link.'));
  }
};
