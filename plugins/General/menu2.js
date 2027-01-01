import { prepareWAMessageMedia } from '@whiskeysockets/baileys';
import sharp from 'sharp';
import { getCommandCategories } from '../../lib/menuCommands.js';
import { BRAND, roundedBox } from '../../lib/brand.js';

const HOSTING_URL = 'https://adezcloud.sryze.cc/';

export default {
    name: 'menu2',
    aliases: ['menufull'],
    description: 'Show all commands grouped by category (rounded box, one per line)',
    run: async (context) => {
        const { client, m, pict, botname, prefix, mode } = context;

        await client.sendMessage(m.chat, { react: { text: '👑', key: m.key } });

        const { categories, total } = await getCommandCategories();
        const pfx = prefix || '.';
        const modeLabel = String(mode || 'private').replace(/^./, c => c.toUpperCase());

        // Greeting tags the user who typed .menu2: "HEY @2547..." with a
        // real mention (LID senders resolved to their phone JID first).
        let displayJid = m.sender;
        if (displayJid && String(displayJid).endsWith('@lid')) {
            try {
                if (globalThis.resolvePhoneFromLid) {
                    const ph = globalThis.resolvePhoneFromLid(displayJid);
                    if (ph && !String(ph).endsWith('@lid')) {
                        const n = String(ph).replace(/\D/g, '');
                        if (n && n.length >= 7 && n.length <= 15) displayJid = n + '@s.whatsapp.net';
                    }
                }
                if (String(displayJid).endsWith('@lid') && client?.signalRepository?.lidMapping?.getPNForLID) {
                    const pn = await client.signalRepository.lidMapping.getPNForLID(displayJid).catch(() => null);
                    if (pn && typeof pn === 'string' && String(pn).includes('@s.whatsapp.net')) {
                        const n = pn.split('@')[0].replace(/\D/g, '');
                        if (n && n.length >= 7 && n.length <= 15) displayJid = n + '@s.whatsapp.net';
                    }
                }
                if (String(displayJid).endsWith('@lid') && m.key) {
                    const alt = m.key.participantAlt || m.key.remoteJidAlt;
                    if (alt && String(alt).endsWith('@s.whatsapp.net')) displayJid = alt;
                }
            } catch {}
        }
        const userTag = '@' + String(displayJid || '').split('@')[0].split(':')[0].replace(/\D/g, '');

        // Rounded-box full menu: header box, then every category box with
        // commands one per line going down.
        const parts = [
            `HEY ${userTag}`,
            '',
            roundedBox(botname || BRAND.name, [
                `Prefix: ${pfx}  Mode: ${modeLabel}`,
                `Commands: ${total}`
            ])
        ];
        for (const cat of categories) {
            const lines = cat.commands.map(c => `${pfx}${c}`);
            parts.push('', roundedBox(cat.name, lines));
        }
        const menuText = parts.join('\n').trim();

        try {
            if (!pict?.length) throw new Error('no menu image');
            const resized = await sharp(pict)
                .resize(736, 1308, { fit: 'cover', position: 'center' })
                .jpeg({ quality: 90 })
                .toBuffer();

            const media = await prepareWAMessageMedia(
                { image: resized },
                { upload: client.waUploadToServer }
            );

            const payload = {
                extendedTextMessage: {
                    endCardTiles: [],
                    text: menuText,
                    matchedText: HOSTING_URL,
                    description: `Powered by ${botname || BRAND.name}`,
                    title: botname || BRAND.name,
                    previewType: 0,
                    jpegThumbnail: media.imageMessage.jpegThumbnail,
                    thumbnailDirectPath: media.imageMessage.directPath,
                    thumbnailSha256: media.imageMessage.fileSha256,
                    thumbnailEncSha256: media.imageMessage.fileEncSha256,
                    mediaKey: media.imageMessage.mediaKey,
                    mediaKeyTimestamp: media.imageMessage.mediaKeyTimestamp,
                    thumbnailHeight: 1308,
                    thumbnailWidth: 736,
                    inviteLinkGroupTypeV2: 0,
                    contextInfo: {
                        mentionedJid: [displayJid],
                        groupMentions: [],
                        statusAttributions: [],
                        forwardingScore: 1,
                        isForwarded: true
                    }
                }
            };

            await client.relayMessage(m.chat, payload, {});
        } catch {
            await client.sendMessage(m.chat, {
                text: menuText,
                mentions: [displayJid]
            });
        }
    }
};
