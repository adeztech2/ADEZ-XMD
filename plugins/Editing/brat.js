import axios from 'axios';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { legacyCard } from '../../lib/brand.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
import { promises as fs } from 'fs';
import path from 'path';
import { sendInteractive } from '../../lib/sendInteractive.js';

export default {
    name: 'brat',
    aliases: ['bratsticker', 'brattext'],
    description: 'Makes brat stickers for your attention-seeking ass',
    run: async (context) => {
        const { client, m, prefix, packname, author } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        const text = m.body.replace(new RegExp(`^${prefix}(brat|bratsticker|brattext)\\s*`, 'i'), '').trim();

        if (!text) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
            return sendInteractive(client, m, `${legacyCard(`BRAT`, `Text required.
@`)}` + m.sender.split('@')[0] + '!\nExample: ' + prefix + 'brat hello', { mentions: [m.sender] });
        }

        try {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

            const apiUrl = `https://api.nexray.web.id/maker/brat?text=${encodeURIComponent(text)}`;

            const imageResponse = await axios.get(apiUrl, {
                responseType: 'arraybuffer',
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                    'Accept': 'image/webp,image/png,image/*,*/*',
                    'Referer': 'https://api.nexray.web.id/',
                    'Origin': 'https://api.nexray.web.id'
                }
            });

            if (!imageResponse.data || imageResponse.data.length < 1000) {
                throw new Error('API returned empty image');
            }

            const tempFile = path.join(__dirname, `temp-brat-${Date.now()}.png`);
            await fs.writeFile(tempFile, imageResponse.data);

            const sticker = new Sticker(tempFile, {
                pack: 'ADEZ XMD',
                author: 'Arnold Adez',
                type: StickerTypes.FULL,
                categories: ['🤩', '🎉'],
                id: '12345',
                quality: 50,
                background: 'transparent'
            });

            const stickerBuffer = await sticker.toBuffer();

            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            await client.sendMessage(m.chat, { sticker: stickerBuffer });

            await fs.unlink(tempFile).catch(() => {});

        } catch (error) {
            console.error('Brat command error:', error);

            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });

            let errorMessage = 'Brat text generation failed.';

            if (error.message.includes('status')) {
                errorMessage = 'API error. Try again later.';
            } else if (error.message.includes('Network')) {
                errorMessage = 'Network error. Check the connection.';
            } else if (error.message.includes('empty')) {
                errorMessage = 'API returned an empty image. Try different text.';
            } else {
                errorMessage = 'Failed to process. Try again later.';
            }

            await sendInteractive(client, m, `${legacyCard(`FAILED`, `Brat text generation failed.
${errorMessage}`)}`);
        }
    }
};