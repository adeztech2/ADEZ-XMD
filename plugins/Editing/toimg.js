import fs from 'fs';
import { exec } from 'child_process';
import path from 'path';
import { tmpdir } from 'os';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'toimg',
    aliases: ['toimage', 'stickertoimg'],
    description: 'Converts stickers to images',
    run: async (context) => {
        const { client, m } = context;
        let mediaPath = null;
        let outPath = null;

        try {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

            if (!m.quoted) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, `${legacyCard(`TO IMAGE`, `Are you illiterate? QUOTE A STICKER.
The command is not a suggestion.`)}`);
            }

            const quotedMime = m.quoted.mimetype || '';
            if (!/webp/.test(quotedMime)) return sendInteractive(client, m, `${legacyCard(`TO IMAGE`, `That is not a sticker. Do you need
glasses? That is clearly not a .webp file.`)}`);

            mediaPath = await m.quoted.download();
            if (!mediaPath) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, `${legacyCard(`FAILED`, `Failed to download the sticker.
Your phone is probably as useless
as you are.`)}`);
            }

            const tempFile = path.join(tmpdir(), `sticker_${Date.now()}.webp`);
            outPath = path.join(tmpdir(), `sticker_${Date.now()}.png`);

            fs.writeFileSync(tempFile, mediaPath);

            await new Promise((resolve, reject) => {
                exec(`ffmpeg -i ${tempFile} ${outPath}`, (err) => {
                    if (err) reject(err);
                    else resolve();
                });
            });

            const imageBuffer = fs.readFileSync(outPath);

            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });

            await client.sendMessage(m.chat, {
                image: imageBuffer,
                caption: `${legacyCard(`TO IMAGE`, `Your sticker is now an image.
A miraculous achievement.`)}`
            });

            await client.sendMessage(m.chat, {
                document: imageBuffer,
                mimetype: 'image/png',
                fileName: `sticker_${Date.now()}.png`,
                caption: `${legacyCard(`PNG FILE`, `PNG version. Slightly less terrible.`)}`
            });

            try {
                fs.unlinkSync(tempFile);
                fs.unlinkSync(outPath);
            } catch (e) {}

        } catch (err) {
            console.error('ToImg error:', err);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });

            let userMessage = 'The conversion failed.';
            if (err.message.includes('timeout')) userMessage = 'Took too long. Your sticker is probably as bloated as your ego.';
            if (err.message.includes('Network Error')) userMessage = 'Network error. Is your router powered by hopes and dreams?';

            await sendInteractive(client, m, `${legacyCard(`FAILED`, `${userMessage}
Error: ${err.message}`)}`);

            try {
                if (mediaPath) fs.unlinkSync(mediaPath);
                if (outPath) fs.unlinkSync(outPath);
            } catch (e) {}
        }
    }
};