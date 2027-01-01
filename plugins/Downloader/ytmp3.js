import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveYoutubeAudio, mediaBuffer, extractYtId } from '../../lib/downloaderChain.js';
import { sendAudioSafe } from '../../lib/sendAudioSafe.js';

import { legacyCard } from '../../lib/brand.js';

export default {
  name: 'ytmp3',
  aliases: ['yta', 'ytaudio'],
  description: 'Download YouTube audio as MP3',
  run: async (context) => {
    const { client, m, text, prefix } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
    const fmt = (msg) => `${legacyCard(`YTMP3`, `${msg}`)}`;

    try {
      const raw = (text || '').trim();
      const id = extractYtId(raw);
      if (!raw || !id) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, fmt(`Example: ${prefix || '.'}ytmp3 https://youtu.be/Ps_6IcvAEm8`));
      }
      const fullUrl = `https://youtube.com/watch?v=${id}`;
      const media = await resolveYoutubeAudio(fullUrl);
      const buf = await mediaBuffer(media);
      const title = (media.title || 'youtube-audio').slice(0, 80);
      const caption = `${legacyCard(`YTMP3`, `🎵 ${title}
⏱ ${media.duration || '-'}`)}`;
      await sendAudioSafe(client, m.chat, buf, { title, quoted: m, caption });
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
    } catch (e) {
      console.error('ytmp3 error:', e);
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      await sendInteractive(client, m, fmt(`Could not fetch that media right now. Please try again later.`));
    }
  }
};
