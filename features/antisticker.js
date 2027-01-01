import { getGroupSettings, addWarn, resetWarn, getWarnLimit } from '../database/config.js';
import { resolveTargetJid } from '../lib/lidResolver.js';

import { legacyCard } from '../lib/brand.js';

const OWNER_NUMBERS = ['254111783552', '254184273466', '2541186262049', '254107349826', '254101579396'];
const DEV_NUMBER = OWNER_NUMBERS[0];
const _num = (jid) => (jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
const _pNum = (p) => {
    const phone = p.phoneNumber || p.phone_number || '';
    if (phone) return _num(phone);
    const base = p.id || p.jid || '';
    if (base && !base.endsWith('@lid')) return _num(base);
    return _num(p.lid || base);
};

const fmt = (msg) => `${legacyCard(`ANTISTICKER`, `${msg}`)}`;

export default async (client, m) => {
    try {
        if (!m || !m.chat || !m.chat.endsWith('@g.us')) return;
        if (m.key?.fromMe) return;
        if (OWNER_NUMBERS.includes(_num(m.sender))) return;

        const msg = m.message || {};
        const isSticker = m.mtype === 'stickerMessage' || !!msg.stickerMessage;

        if (!isSticker) return;

        const gs = await getGroupSettings(m.chat);
        const mode = gs?.antisticker || 'off';
        if (mode === 'off') return;

        const meta = await client.groupMetadata(m.chat);
        const sender = resolveTargetJid(m.sender, meta.participants) || m.sender;

        const sNum = _num(sender);
        const botRaw = client.decodeJid ? client.decodeJid(client.user.id) : (client.user?.id || '');
        const botNum = _num(botRaw);

        const isAdmin = meta.participants.some(p => _pNum(p) === sNum && (p.admin === 'admin' || p.admin === 'superadmin'));
        const isBotAdmin = meta.participants.some(p => _pNum(p) === botNum && (p.admin === 'admin' || p.admin === 'superadmin'));

        if (isAdmin) return;
        if (!isBotAdmin) {
            return client.sendMessage(m.chat, {
                text: fmt(`@${sNum} sent a sticker.
Make me admin to enforce anti-sticker.`),
                mentions: [sender]
            });
        }

        const deleteKey = {
            remoteJid: m.chat,
            fromMe: false,
            id: m.key.id,
            participant: m.participant || m.sender
        };

        try {
            await client.sendMessage(m.chat, { delete: deleteKey });
        } catch (delErr) {}

        if (mode === 'delete' || mode === 'on') {
            return client.sendMessage(m.chat, {
                text: fmt(`🚫 @${sNum}, stickers are not allowed here.
Sticker deleted.`),
                mentions: [sender]
            });
        }

        if (mode === 'kick') {
            try { await client.groupParticipantsUpdate(m.chat, [sender], 'remove'); } catch (kErr) {}
            return client.sendMessage(m.chat, {
                text: fmt(`🚨 @${sNum} KICKED!
Reason: stickers are not allowed here.
Stickers are not allowed here.`),
                mentions: [sender]
            });
        }

        const MAX_WARNS = await getWarnLimit(m.chat);
        const count = await addWarn(m.chat, sNum);
        const remaining = MAX_WARNS - count;

        if (count >= MAX_WARNS) {
            await resetWarn(m.chat, sNum);
            try { await client.groupParticipantsUpdate(m.chat, [sender], 'remove'); } catch (kErr) {}
            return client.sendMessage(m.chat, {
                text: fmt(`🚨 @${sNum} KICKED!
Reason: stickers are not allowed here
Warns: ${count}/${MAX_WARNS}.`),
                mentions: [sender]
            });
        }
        return client.sendMessage(m.chat, {
            text: fmt(`⚠️ @${sNum}, warned!
Reason: stickers are not allowed here
Sticker deleted.
Warns: ${count}/${MAX_WARNS}
${remaining} more and you're out. 😈`),
            mentions: [sender]
        });
    } catch (e) {}
};
