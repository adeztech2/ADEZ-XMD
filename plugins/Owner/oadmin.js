import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, Owner, isBotAdmin } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

                 if (!m.isGroup) {
                     await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                     return sendInteractive(client, m, `${legacyCard(`OADMIN`, `
This command is meant for groups.`)}`);
                 }
         if (!isBotAdmin) {
             await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
             return sendInteractive(client, m, `${legacyCard(`OADMIN`, `
I need admin privileges.`)}`);
         }

                 await client.groupParticipantsUpdate(m.chat,  [m.sender], 'promote');
 sendInteractive(client, m, `${legacyCard(`PROMOTED`, `Promoted. Now you have power.`)}`);
          })

}
