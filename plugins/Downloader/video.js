import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveYoutubeVideo, mediaBuffer, isYoutubeUrl, youtubeSearch } from '../../lib/downloaderChain.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  const { client, m, text } = context;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
  const fmt = (msg) => `${legacyCard(`VIDEO`, `${msg}`)}`;
  if (!text) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, fmt('Type a title or YouTube link.\nExample: .video PIXY LEGACY'));
  }
  try {
    let url = text.trim();
    let video = null;
    if (!isYoutubeUrl(url)) {
      const hits = await youtubeSearch(`${text} official`, { limit: 1 });
      video = hits[0] || null;
      if (!video?.url) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, fmt(`Nothing found for "${text}".`));
      }
      url = video.url;
    }
    // pass the search hit through so the resolver skips its own metadata lookup
    const meta = video ? { title: video.title, channel: video.channel, duration: video.duration, seconds: video.seconds, thumbnail: video.thumbnail } : null;
    const media = await resolveYoutubeVideo(url, '720', meta);
    const buf = await mediaBuffer(media);
    const title = (media.title || video?.title || 'video').slice(0, 80);
    await client.sendMessage(m.chat, {
      video: buf,
      mimetype: 'video/mp4',
      fileName: `${title}.mp4`,
      caption: `*${title}*
${media.channel || video?.channel || ''} · ${media.duration || video?.duration || ''}`.trim()
    }, { quoted: m });
    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
  } catch (error) {
    console.error('Video error:', error);
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    await sendInteractive(client, m, fmt(`Download failed.
${error.message || error}`));
  }
};
