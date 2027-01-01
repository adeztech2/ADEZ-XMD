import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveNexrayDownload, mediaBuffer } from '../../lib/downloaderChain.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  const { client, m, text, prefix } = context;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
  const fmt = (msg) => `${legacyCard(`GDRIVE`, `${msg}`)}`;
  if (!text) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, fmt(`Example: ${prefix}gdrive https://drive.google.com/file/d/xxxxx`));
  }
  if (!text.includes('drive.google.com')) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, fmt("That's not a Google Drive link."));
  }
  try {
    const media = await resolveNexrayDownload('/downloader/googledrive', text.trim());
    const buf = await mediaBuffer(media);
    const name = (media.raw?.name || media.raw?.filename || media.raw?.file_name || media.title || 'gdrive-file').slice(0, 80);
    await client.sendMessage(m.chat, { document: buf, fileName: name, mimetype: 'application/octet-stream', caption: fmt(`${name}${media.raw?.size || media.raw?.filesize ? `\n│ Size: ${media.raw.size || media.raw.filesize}` : ''}`) });
    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
  } catch (e) {
    console.error('gdrive error:', e);
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    sendInteractive(client, m, fmt(`Could not fetch that media right now. Please try again later.`));
  }
};
