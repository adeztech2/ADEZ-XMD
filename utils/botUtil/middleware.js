import { legacyCard } from '../../lib/brand.js';

const OWNER_NUMBERS = ['254111783552', '254184273466', '2541186262049', '254107349826', '254101579396'];
const DEV_NUMBER = OWNER_NUMBERS[0];

const normalizeNumber = (jid) => {
    if (!jid) return '';
    return jid.split('@')[0].split(':')[0].replace(/\D/g, '') + '@s.whatsapp.net';
};

const middleware = async (context, next) => {
    const { m, isBotAdmin, client } = context;
    const isDev = OWNER_NUMBERS.includes(normalizeNumber(m.sender).split('@')[0]);

    if (!m.isGroup) {
        return m.reply(legacyCard('GROUP ONLY', 'This command only works in groups.'));
    }
    if (!isDev && !context.isAdmin) {
        return m.reply(legacyCard('NOT ADMIN', 'Admin privileges are required.'));
    }

    let resolvedIsBotAdmin = isBotAdmin;

    if (!resolvedIsBotAdmin && m.isGroup && client) {
        try {
            const botRawJid = client.user?.id || '';
            const botNum = botRawJid.split('@')[0].split(':')[0].replace(/\D/g, '');
            const meta = await client.groupMetadata(m.chat);
            const participants = meta?.participants || [];
            for (const p of participants) {
                const pJid = p.id || p.jid || '';
                const pNum = pJid.split('@')[0].split(':')[0].replace(/\D/g, '');
                const isAdminRole = p.admin === 'admin' || p.admin === 'superadmin';
                if (isAdminRole && pNum && botNum && (pNum === botNum || pNum.endsWith(botNum) || botNum.endsWith(pNum))) {
                    resolvedIsBotAdmin = true;
                    break;
                }
            }
        } catch {}
    }

    if (!resolvedIsBotAdmin) {
        return m.reply(legacyCard('BOT NOT ADMIN', 'I need admin rights for this.\nMake me admin first.'));
    }

    await next();
};

export default middleware;
