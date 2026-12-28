import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveSpotify, mediaBuffer } from '../../lib/downloaderChain.js';

import { legacyCard } from '../../lib/brand.js';

export default {
  name: 'spotify',
  aliases: ['spotifydl', 'spoti', 'spt'],
  description: 'Downloads songs from Spotify',
  run: async (context) => {
    const { client, m, text } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});

    try {
      const query = (text || '').trim();
      if (!query) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, legacyCard(`SPOTIFY`, `Give me a song name or a Spotify link.`));
      }

      if (query.length > 200) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, legacyCard(`SPOTIFY`, `Song title longer than my patience. 200 chars MAX!`));
      }

      const song = await resolveSpotify(query);
      const buf = await mediaBuffer(song);
      const filename = song.title || 'Unknown Song';
      const artist = song.artist || song.channel || 'Unknown Artist';

      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});

      await client.sendMessage(m.chat, {
        audio: buf,
        mimetype: 'audio/mpeg',
        fileName: `${filename}.mp3`,
        contextInfo: {
          externalAdReply: {
            title: filename.substring(0, 30),
            body: artist.substring(0, 30),
            thumbnailUrl: song.thumbnail || '',
            sourceUrl: '',
            mediaType: 1,
            renderLargerThumbnail: true
          }
        }
      });

      await client.sendMessage(m.chat, {
        document: buf,
        mimetype: 'audio/mpeg',
        fileName: `${filename.replace(/[<>:"/\\|?*]/g, '_')}.mp3`,
        caption: `${legacyCard(`SPOTIFY`, `${filename} - ${artist}`)}`
      });

    } catch (error) {
      console.error('Spotify error:', error);
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      await sendInteractive(client, m, `${legacyCard(`SPOTIFY ERROR`, `Download failed.
${error.message}`)}`);
    }
  }
};
