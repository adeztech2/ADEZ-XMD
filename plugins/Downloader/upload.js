import { generateWAMessageFromContent, proto } from '@whiskeysockets/baileys';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { uploadToUrl } from '../../lib/toUrl.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'upload',
    aliases: ['upl', 'url', 'tourl', 'fileupload'],
    run: async (context) => {
        const { client, m } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        try {
            const q = m.quoted ? m.quoted : m;
            const mime = (q.msg || q).mimetype || '';

            if (!mime) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, `${legacyCard(`ERROR`, `Quote or send a media file to upload.`)}`);
            }

            const mediaBuffer = await q.download();

            if (mediaBuffer.length > 256 * 1024 * 1024) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, `${legacyCard(`ERROR`, `File too large! Max 256MB.`)}`);
            }

            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

            const ext = mime.split('/')[1] || 'bin';
            const link = await uploadToUrl(mediaBuffer, ext);
            const fileSizeMB = (mediaBuffer.length / (1024 * 1024)).toFixed(2);

            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });

            const resultText = `${legacyCard(`UPLOAD DONE`, `
🔗 *Link:* ${link}
📁 *Size:* ${fileSizeMB} MB`)}`;

            try {
                const msg = await generateWAMessageFromContent(m.chat, proto.Message.fromObject({
                    interactiveMessage: {
                        body: { text: resultText },
                        footer: { text: '' },
                        nativeFlowMessage: {
                            messageVersion: 1,
                            buttons: [{
                                name: 'cta_copy',
                                buttonParamsJson: JSON.stringify({ display_text: 'Copy Link', copy_code: link })
                            }],
                            messageParamsJson: ''
                        }
                    }
                }), { userJid: client.user?.id });
                await client.relayMessage(m.chat, msg.message, { messageId: msg.key.id });
            } catch {
                await sendInteractive(client, m, resultText);
            }

        } catch (err) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            sendInteractive(client, m, `${legacyCard(`UPLOAD ERROR`, `Upload failed, try again.`)}`);
        }
    }
};
