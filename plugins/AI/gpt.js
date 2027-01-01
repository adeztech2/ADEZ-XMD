import { sendInteractive } from '../../lib/sendInteractive.js';
import { groqChat } from '../../lib/groqChat.js';
import { nyxAI } from '../../lib/nyx.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'gpt',
    aliases: ['ai', 'chatgpt'],
    description: 'Chat with AI',
    run: async (context) => {
        const { client, m, text, prefix } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
        if (!text) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`GPT`, `Example: ${prefix || '.'}gpt hello`)}`);
        }
        try {
            const { reply } = await groqChat({
                messages: [
                    { role: 'system', content: 'You are a helpful, smart AI assistant. Be clear and useful.' },
                    { role: 'user', content: text }
                ],
                temperature: 0.7,
                max_tokens: 1024
            });
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            await sendInteractive(client, m, `${legacyCard(`GPT`, `${reply}`)}`);
        } catch (error) {
            try {
                const reply = await nyxAI(text);
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, `${legacyCard(`GPT`, `${reply}`)}`);
            } catch {}
            console.error('GPT error:', error);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            await sendInteractive(client, m, `${legacyCard(`GPT`, `${error.message || error}`)}`);
        }
    }
};
