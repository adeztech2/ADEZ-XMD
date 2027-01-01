import { sendInteractive } from '../../lib/sendInteractive.js';
import { dlDownload } from '../../lib/downloaderChain.js';
import { xvVideo } from '../../lib/xvideos.js';
import { legacyCard } from '../../lib/brand.js';

const box = (body) => `${legacyCard('', `${body}`)}`;

export default {
  name: 'xx',
  aliases: [],
  description: 'Download an Xvideos video',
  run: async (context) => {
    const { client, m, text } = context;
    const link = (String(text || '').match(/https?:\/\/(?:www\.)?xvideos\.com\/\S+/i) || [])[0];
    if (!link) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      return sendInteractive(client, m, box('Give me an Xvideos link.\nExample: .xx https://www.xvideos.com/videoXXXX/title\nSearch first: .xxs query'));
    }
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
    try {
      const info = await xvVideo(link);
      let buf;
      try {
        buf = await dlDownload(info.url, { timeout: 180000, headers: { Referer: 'https://www.xvideos.com/' } });
      } catch (e) {
        if (info.low && info.low !== info.url) {
          buf = await dlDownload(info.low, { timeout: 180000, headers: { Referer: 'https://www.xvideos.com/' } });
        } else throw e;
      }
      await client.sendMessage(m.chat, {
        video: buf,
        mimetype: 'video/mp4',
        fileName: 'adez-xmd-xx.mp4',
        caption: box(info.title || 'Video')
      });
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
    } catch (e) {
      console.error('xx error:', e);
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      const msg = /restricted/.test(String(e?.message || ''))
        ? 'That video is restricted and cannot be downloaded.'
        : /too large/.test(String(e?.message || ''))
          ? 'That video is too large for WhatsApp.'
          : 'Could not download that video. Check the link and try again.';
      return sendInteractive(client, m, box(msg));
    }
  }
};
