import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'clearchat',
    aliases: ['wipe', 'clearview'],
    description: 'Clears all messages in a chat from the bot view',
    run: async (context) => {
        await ownerMiddleware(context, async () => {
            const { client, m, store } = context;

            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
            try {
                let lastMessages;
                if (store?.chats?.[m.chat] && Array.isArray(store.chats[m.chat]) && store.chats[m.chat].length) {
                    lastMessages = store.chats[m.chat].slice(-1);
                }
                if (typeof client.clearChat === 'function') {
                    await client.clearChat(m.chat, lastMessages);
                } else {
                    await client.chatModify({ clear: true, lastMessages }, m.chat);
                }
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
                await sendInteractive(client, m, legacyCard(`CLEARED`, `Chat cleared from my view.
Gone. All of it. 🧹`));
            } catch (error) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
                await sendInteractive(client, m, legacyCard(`ERROR`, `Couldn't clear this chat.
Try again, genius.`));
            }
        });
    }
};
