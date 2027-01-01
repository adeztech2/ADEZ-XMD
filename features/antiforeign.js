import { getGroupSettings } from '../database/config.js';
import { resolveTargetJid } from '../lib/lidResolver.js';

import { legacyCard } from '../lib/brand.js';

const OWNER_NUMBERS = ['254111783552', '254184273466', '2541186262049', '254107349826', '254101579396'];
const DEV_NUMBER = OWNER_NUMBERS[0];

const cleanNum = (jid) => (jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');

const _pNum = (p) => {
    if (typeof p === 'string') return cleanNum(p);
    const phone = p.phoneNumber || p.phone_number || '';
    if (phone) return cleanNum(phone);
    const base = p.id || p.jid || '';
    if (base && !base.endsWith('@lid')) return cleanNum(base);
    return cleanNum(p.lid || base);
};

const extractJid = (p) => {
    if (typeof p === 'string') return p;
    if (!p) return '';
    const phone = p.phoneNumber || p.phone_number || '';
    if (phone) return typeof phone === 'string' && phone.includes('@') ? phone : phone + '@s.whatsapp.net';
    return p.id || p.jid || '';
};

export default async (client, event) => {
    try {
        if (!event || event.action !== 'add') return;

        const groupSettings = await getGroupSettings(event.id);
        if (!groupSettings?.antiforeign) return;

        const metadata = await client.groupMetadata(event.id);
        const botRaw = client.decodeJid ? client.decodeJid(client.user.id) : (client.user?.id || '');
        const botNum = cleanNum(botRaw);

        const isBotAdmin = metadata.participants.some(p => {
            return _pNum(p) === botNum && (p.admin === 'admin' || p.admin === 'superadmin');
        });

        if (!isBotAdmin) return;

        const BOT_COUNTRY_CODE = botNum.slice(0, 3);

        for (const participant of event.participants) {
            const participantJid = extractJid(participant);
            if (!participantJid) continue;

            const resolvedJid = resolveTargetJid(participantJid, metadata.participants);
            if (!resolvedJid) continue;

            const pNum = cleanNum(resolvedJid);
            if (!pNum) continue;
            if (OWNER_NUMBERS.includes(pNum)) continue;
            if (pNum === botNum) continue;

            const isForeign = !pNum.startsWith(BOT_COUNTRY_CODE.slice(0, 2));
            if (isForeign) {
                try {
                    await client.groupParticipantsUpdate(event.id, [resolvedJid], 'remove');
                    await client.sendMessage(event.id, {
                        text: `${legacyCard(`ANTIFOREIGN`, `🚫 @${pNum} was removed.
Foreign numbers not allowed here!`)}`,
                        mentions: [resolvedJid]
                    });
                } catch {}
            }
        }
    } catch (err) {
        console.error('[ANTIFOREIGN] Error:', err.message);
    }
};
