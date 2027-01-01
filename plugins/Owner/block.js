import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { resolveTargetJid } from '../../lib/lidResolver.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

const OWNER_NUMBERS = ['254111783552', '254184273466', '2541186262049', '254107349826', '254101579396'];
const DEV_NUMBER = OWNER_NUMBERS[0];

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, text } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        let rawJid = null;

        if (!m.isGroup && !m.quoted && !text) {
            const chatUser = m.chat.split('@')[0].split(':')[0].replace(/\D/g, '');
            if (chatUser) rawJid = chatUser + '@s.whatsapp.net';
        }

        if (!rawJid && m.quoted?.sender) rawJid = m.quoted.sender;
        if (!rawJid && m.mentionedJid && m.mentionedJid.length > 0) rawJid = m.mentionedJid[0];
        if (!rawJid && text && text.replace(/[^0-9]/g, '')) rawJid = text.replace(/[^0-9]/g, '') + '@s.whatsapp.net';
        if (!rawJid && !m.isGroup) { const chatUser = m.chat.split('@')[0].split(':')[0].replace(/\D/g, ''); if (chatUser) rawJid = chatUser + '@s.whatsapp.net'; }

        if (!rawJid) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`BLOCK`, `Tag, reply, or give a number to block. 😒`)}`);
        }

        let participants = [];
        if (m.isGroup) {
            try { const meta = await client.groupMetadata(m.chat); participants = meta.participants || []; } catch {}
        }

        let blockJid = resolveTargetJid(rawJid, participants);

        if (!blockJid && !m.isGroup) {
            const chatUser = m.chat.split('@')[0].split(':')[0].replace(/\D/g, '');
            if (chatUser) blockJid = chatUser + '@s.whatsapp.net';
        }

        if (!blockJid) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`BLOCK`, `Couldn't resolve that user. Try again.`)}`);
        }

        const _targetNum = blockJid.split('@')[0].replace(/\D/g, '');
        const _botNum = (client.user.id.split(':')[0].split('@')[0].replace(/\D/g, ''));
        if (OWNER_NUMBERS.includes(_targetNum) || _targetNum === _botNum) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`BLOCK`, `That command cannot be used on the dev or the bot.`)}`);
        }

        try {
            await client.updateBlockStatus(blockJid, 'block');
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            const parts = blockJid.split('@')[0];
            return sendInteractive(client, m, `${legacyCard(`BLOCKED`, `+${parts} is blocked.`)}`);
        } catch (e) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`BLOCK FAILED`, `Couldn't block that user. They may already be blocked.`)}`);
        }
    });
};
