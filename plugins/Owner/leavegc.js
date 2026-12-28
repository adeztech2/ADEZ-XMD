import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, Owner, participants, botname } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        if (!botname) {
            console.error(`Botname not set.`);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`LEAVEGC`, `
Missing botname in context.
Contact the developer.`)}`);
        }

        if (!Owner) {
            console.error(`Owner not set.`);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`LEAVEGC`, `
Missing owner in context.
Contact the developer.`)}`);
        }

        if (!m.isGroup) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`LEAVEGC`, `
This command only works
in groups.`)}`);
        }

        try {
            const maxMentions = 50;
            const mentions = participants.slice(0, maxMentions).map(a => a.id);
            await client.sendMessage(m.chat, {
                text: `${legacyCard(`LEAVING`, `${botname} is leaving this group.
Goodbye everyone. ${mentions.length < participants.length ? '(Too many members to mention all.)' : ''}`)}`,
                mentions
            });
            console.log(`[LEAVE-DEBUG] Leaving group ${m.chat}, mentioned ${mentions.length} participants`);
            await client.groupLeave(m.chat);
        } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            console.error(`[LEAVE-ERROR] Couldn't leave the group: ${error.stack}`);
            await sendInteractive(client, m, `${legacyCard(`ERROR`, `Couldn't leave the group, @${m.sender.split('@')[0].split(':')[0]}.
${error.message}. Try again later.`)}`);
        }
    });
};
