import { getSettings, updateSetting } from '../../database/config.js';
import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, args } = context;
        const newStickerWM = args.join(" ") || null;

        let settings = await getSettings();

        if (!settings) {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return await sendInteractive(client, m, `${legacyCard(`STICKER WM`, `Settings not found. Something's seriously broken.`)}`);
        }

        if (newStickerWM !== null) {
            if (newStickerWM === 'null') {
                if (!settings.packname) {
                    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                    return await sendInteractive(client, m, `${legacyCard(`STICKER WM`, `Bot already has no sticker watermark, genius.`)}`);
                }
                await updateSetting('packname', '');
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
                await sendInteractive(client, m, `${legacyCard(`STICKER WM`, `Sticker watermark removed. Happy now?`)}`);
            } else {
                if (settings.packname === newStickerWM) {
                    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                    return await sendInteractive(client, m, `${legacyCard(`STICKER WM`, `Watermark already set to: ${newStickerWM}`)}`);
                }
                await updateSetting('packname', newStickerWM);
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
                await sendInteractive(client, m, `${legacyCard(`STICKER WM`, `Watermark updated to: ${newStickerWM}`)}`);
            }
        } else {
            await sendInteractive(client, m, `${legacyCard(`STICKER WM`, `Current watermark: ${settings.packname || 'None set'}

Use '${settings.prefix}stickerwm null' to remove
Use '${settings.prefix}stickerwm <text>' to set`)}`);
        }
    });
};
