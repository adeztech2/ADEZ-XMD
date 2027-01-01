import { getGroupSettings } from '../database/config.js';
import { resolveTargetJid } from '../lib/lidResolver.js';

const OWNER_NUMBERS = ['254111783552', '254184273466', '2541186262049', '254107349826', '254101579396'];
const DEV_NUMBER = OWNER_NUMBERS[0];

const isDevJid = (jid) => {
    if (!jid) return false;
    return OWNER_NUMBERS.includes(jid.split('@')[0].split(':')[0].replace(/\D/g, ''));
};

export default async (client, m, isBotAdmin, itsMe, isAdmin, Owner, body) => {
    if (!m.isGroup) return;
    if (isDevJid(m.sender)) return;

    const groupSettings = await getGroupSettings(m.chat);
    const antitag = groupSettings?.antitag;

    if (antitag && !Owner && isBotAdmin && !isAdmin && m.mentionedJid && m.mentionedJid.length > 10) {
        if (itsMe) return;

        const groupMetadata = await client.groupMetadata(m.chat);
        const sender = resolveTargetJid(m.sender, groupMetadata.participants);
        if (!sender) return;
        const username = sender.split('@')[0];

        try {
            await client.sendMessage(m.chat, {
                text: `@${username}, do not mass tag!`,
                contextInfo: { mentionedJid: [sender] }
            }, { quoted: m });
            await client.sendMessage(m.chat, {
                delete: {
                    remoteJid: m.chat,
                    fromMe: false,
                    id: m.key.id,
                    participant: m.key.participant || m.sender
                }
            });
            await client.groupParticipantsUpdate(m.chat, [sender], 'remove');
        } catch (e) {}
    }
};
