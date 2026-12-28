import fetch from 'node-fetch';
import { Sticker, StickerTypes } from 'wa-sticker-formatter';
import { promises as fs } from 'fs';
import path from 'path';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { client, m, text, prefix, packname, author } = context;
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    try {
        if (!text) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`TELEGRAM STICKER`, `Give me a Telegram sticker pack name or link!

Example: ${prefix}ts itzel39`)}`);
        }

        let packName = text.trim();
        if (packName.includes('t.me/addstickers/')) {
            const match = packName.match(/t\.me\/addstickers\/([a-zA-Z0-9_]+)/);
            if (match) packName = match[1];
        }

        const apiUrl = `https://t.me/addstickers/${packName}`;
        const encodedUrl = encodeURIComponent(apiUrl);
        const apiEndpoint = `https://api.nexray.eu.cc/tools/telegram-sticker?url=${encodedUrl}`;

        const response = await fetch(apiEndpoint, {
            method: 'GET',
            headers: { 'User-Agent': 'Mozilla/5.0' }
        });

        if (!response.ok) throw new Error(`API request failed: ${response.status}`);

        const data = await response.json();

        if (!data?.status || !data?.result?.sticker || data.result.sticker.length === 0) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`TELEGRAM STICKER`, `That sticker pack doesn't exist or
your internet is worse than your face.

Pack: ${packName}`)}`);
        }

        const stickers = data.result.sticker;
        const packTitle = data.result.title || packName;
        const stickerPack = 'ADEZ XMD';
        const stickerAuthor = 'Arnold Adez';

        await client.sendMessage(m.chat, { react: { text: '🔃', key: m.reactKey } });
        await sendInteractive(client, m, `${legacyCard(`TELEGRAM STICKER`, `Pack: ${packTitle}
Total: ${stickers.length} stickers
Converting to WhatsApp stickers...`)}`);

        let sentCount = 0;
        let failedCount = 0;
        let tgsSkipped = 0;

        for (let i = 0; i < stickers.length; i++) {
            let tempFile = null;
            try {
                const sticker = stickers[i];
                const stickerUrl = sticker.url;

                if (stickerUrl.endsWith('.tgs')) { tgsSkipped++; continue; }

                const isVideo = stickerUrl.endsWith('.webm');
                const ext = isVideo ? 'webm' : 'webp';
                tempFile = path.join('/tmp', `ts-${Date.now()}-${i}.${ext}`);

                const stickerResponse = await fetch(stickerUrl);
                if (!stickerResponse.ok) throw new Error(`Download failed: ${stickerResponse.status}`);

                const stickerBuffer = Buffer.from(await stickerResponse.arrayBuffer());
                await fs.writeFile(tempFile, stickerBuffer);

                const waSticker = new Sticker(tempFile, {
                    pack: stickerPack,
                    author: stickerAuthor,
                    type: isVideo ? StickerTypes.CROPPED : StickerTypes.FULL,
                    categories: sticker.emoji ? [sticker.emoji] : ['🤔'],
                    quality: 50 });

                const stickerBufferFinal = await waSticker.toBuffer();
                await client.sendMessage(m.chat, { sticker: stickerBufferFinal });
                sentCount++;

                if ((i + 1) % 3 === 0) await new Promise(r => setTimeout(r, 800));

            } catch { failedCount++; }
            finally {
                if (tempFile) await fs.unlink(tempFile).catch(() => {});
            }
        }

        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });

        const extraNote = tgsSkipped > 0 ? `
Skipped ${tgsSkipped} .tgs (Lottie, unsupported)` : '';
        await sendInteractive(client, m, `${legacyCard(`TELEGRAM STICKER`, `Success: ${sentCount} stickers
Failed: ${failedCount} stickers${extraNote}
Pack: ${packTitle}`)}`);

    } catch (error) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        await sendInteractive(client, m, `${legacyCard(`ERROR`, `Something broke!
Either the API is down or
the sticker pack name is invalid.`)}`);
    }
};
