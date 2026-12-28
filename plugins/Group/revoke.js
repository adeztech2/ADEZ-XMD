import middleware from '../../utils/botUtil/middleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    await middleware(context, async () => {
        const { client, m, groupMetadata } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        try {
            await client.groupRevokeInvite(m.chat);
            const newCode = await client.groupInviteCode(m.chat);
            const newLink = `https://chat.whatsapp.com/${newCode}`;
            const dmJid = typeof m.sender === 'string' && m.sender.endsWith('@s.whatsapp.net') ? m.sender : null;
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            if (dmJid) {
                await sendInteractive(client, m, `${legacyCard(`REVOKED`, `Group link revoked!
New link sent to your DM.`)}`);
                await client.sendMessage(dmJid, {
                    text: `${legacyCard(`NEW LINK`, `${newLink}

New group link for ${groupMetadata?.subject || m.chat}`)}`
                });
            } else {
                await sendInteractive(client, m, `${legacyCard(`REVOKED`, `Group link revoked!
New link: ${newLink}`)}`);
            }
        } catch (e) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            await sendInteractive(client, m, `Failed to revoke link: ${e.message?.slice(0, 60)}`);
        }
    });
};
