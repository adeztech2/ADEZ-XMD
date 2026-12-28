import { sendInteractive } from '../../lib/sendInteractive.js';
  import { youtubeSearch } from '../../lib/downloaderChain.js';
import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  const { client, m, text } = context;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

  const formatStylishReply = (message) => {
    return `${legacyCard(`SONG`, `${message}`)}`;
  };

  if (!text) {
    await client.sendMessage(m.chat, { react: { text:'❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, formatStylishReply("Provide a song name. 🎵"));
  }

  if (text.length > 100) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, formatStylishReply("Keep the song name short — max 100 characters."));
  }

  const videos = await youtubeSearch(text, { limit: 1 });
  if (!videos || videos.length === 0) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, formatStylishReply("No songs found. Try different keywords."));
  }

  const song = videos[0];
  const title = song.title;
  const artist = song.channel || "Unknown Artist";
  const views = song.views ? song.views.toLocaleString() : "Unknown";
  const duration = song.duration || "Unknown";
  const uploaded = song.published || "Unknown";
  const thumbnail = song.thumbnail || "";
  const videoUrl = song.url;

  const response = `${legacyCard(`SONG`, ``)}` +
                  `*${title}* found for @${m.sender.split('@')[0].split(':')[0]}! 🎶
` +
                  `🎤 *Artist*: ${artist}
` +
                  `👀 *Views*: ${views}
` +
                  `⏱ *Duration*: ${duration}
` +
                  `📅 *Uploaded*: ${uploaded}
` +
                  (thumbnail ? `🖼 *Thumbnail*: ${thumbnail}
` : '') +
                  `🔗 *Video*: ${videoUrl}
` +
                  `━━━━━━━━━━
` +
                  `Powered by ADEZ XMD`;

  await sendInteractive(client, m, formatStylishReply(response));
};