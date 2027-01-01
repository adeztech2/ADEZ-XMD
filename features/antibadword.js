import { getGroupSettings, addWarn, resetWarn, getWarnLimit, getBadWords } from '../database/config.js';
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

const isDevJid = (jid) => OWNER_NUMBERS.includes(_num(jid));

const fmt = (msg) => `${legacyCard(`ANTIBADWORD`, `${msg}`)}`;

const DEFAULT_BAD_WORDS = [
    'fuck', 'fucking', 'fucker', 'motherfucker', 'asshole', 'bitch', 'bastard',
    'dick', 'pussy', 'cunt', 'nigger', 'nigga', 'whore', 'slut', 'faggot', 'retard'
];

function containsBadWord(text, words) {
    const lower = (text || '').toLowerCase();
    for (const w of words) {
        if (!w) continue;
        const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (re.test(lower)) return w;
    }
    return null;
}

export default async (client, m) => {
    try {
        if (!m || !m.chat || !m.chat.endsWith('@g.us')) return;
        if (m.key?.fromMe) return;
        if (isDevJid(m.sender)) return;

        const groupSettings = await getGroupSettings(m.chat);
        const mode = (groupSettings.antibadword || 'off').toLowerCase();
        if (mode === 'off') return;

        const msg = m.message || {};
        const text = m.text || msg.conversation || msg.extendedTextMessage?.text ||
            msg.imageMessage?.caption || msg.videoMessage?.caption ||
            msg.documentMessage?.caption || '';
        if (!text) return;

        const customWords = await getBadWords(m.chat);
        const words = [...DEFAULT_BAD_WORDS, ...customWords];
        const matched = containsBadWord(text, words);
        if (!matched) return;

        const groupMetadata = await client.groupMetadata(m.chat);
        const sender = resolveTargetJid(m.sender, groupMetadata.participants);
        if (!sender) return;

        const senderNum = _num(sender);
        const botRaw = client.decodeJid ? client.decodeJid(client.user.id) : (client.user?.id || '');
        const botNum = _num(botRaw);

        const isAdmin = groupMetadata.participants.some(p => _pNum(p) === senderNum && (p.admin === 'admin' || p.admin === 'superadmin'));
        const isBotAdmin = groupMetadata.participants.some(p => _pNum(p) === botNum && (p.admin === 'admin' || p.admin === 'superadmin'));

        if (isAdmin) return;

        const username = senderNum || sender.split('@')[0];

        if (!isBotAdmin) {
            await client.sendMessage(m.chat, {
                text: fmt(`@${username} used a bad word.
Make me admin to enable enforcement.`),
                mentions: [sender] });
            return;
        }

        try {
            await client.sendMessage(m.chat, {
                delete: {
                    remoteJid: m.chat,
                    fromMe: false,
                    id: m.key.id,
                    participant: m.key.participant || m.sender
                }
            });
        } catch {}

        if (mode === 'delete') {
            return;
        }

        if (mode === 'kick') {
            try {
                await client.groupParticipantsUpdate(m.chat, [sender], 'remove');
                await client.sendMessage(m.chat, {
                    text: fmt(`🚨 @${username} KICKED!
Reason: Bad language
Kick mode enabled.`),
                    mentions: [sender]
                });
            } catch {}
            return;
        }

        const MAX_WARNS = await getWarnLimit(m.chat);
        const newCount = await addWarn(m.chat, username);
        const remaining = MAX_WARNS - newCount;

        if (newCount >= MAX_WARNS) {
            await resetWarn(m.chat, username);
            try { await client.groupParticipantsUpdate(m.chat, [sender], 'remove'); } catch {}
            await client.sendMessage(m.chat, {
                text: fmt(`🚨 @${username} KICKED!
Reason: Bad language
Warns: ${newCount}/${MAX_WARNS}
Warn limit reached.
Warn count wiped clean.`),
                mentions: [sender]
            });
            return;
        }

        await client.sendMessage(m.chat, {
            text: fmt(`⚠️ @${username}, warned!
Reason: Bad language
Message deleted.
Warns: ${newCount}/${MAX_WARNS}
${remaining} warnings remaining.`),
            mentions: [sender]
        });
    } catch (err) {
        console.error('[ANTIBADWORD] Error:', err.message);
    }
};
