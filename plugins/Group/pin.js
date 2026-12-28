import middleware from '../../utils/botUtil/middleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'pin',
    aliases: ['pinmsg', 'unpin'],
    description: 'Pin or unpin a message in a group',
    run: async (context) => {
        await middleware(context, async () => {
            const { client, m, args } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

            if (!m.quoted) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, legacyCard(`PIN`, `Quote a message to pin it,
you absolute muppet.`));
            }

            const isUnpin = (args[0] || '').toLowerCase() === 'unpin';

            const messageKey = {
                id: m.quoted.id,
                remoteJid: m.chat,
                participant: m.quoted.sender
            };

            try {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
                if (isUnpin) {
                    await client.unpinMessage(m.chat, messageKey);
                } else {
                    await client.pinMessage(m.chat, messageKey);
                }
                await sendInteractive(client, m, legacyCard(`${isUnpin ? 'UNPINNED' : 'PINNED'}`, `Message ${isUnpin ? 'unpinned' : 'pinned'} successfully.`));
            } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                console.error('[PIN ERROR]', error?.message || error);
                const msg = error?.message || String(error);
                const isAuth = msg.includes('forbidden') || msg.includes('not-authorized') || msg.includes('403');
                if (isAuth) {
                    await sendInteractive(client, m, legacyCard(`ERROR`, `Failed to pin. Make sure I'm admin.`));
                } else {
                    await sendInteractive(client, m, legacyCard(`ERROR`, `Pin failed: `) + msg.slice(0, 80) + '');
                }
            }
        });
    }
};
