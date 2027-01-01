import { sendInteractive } from '../../lib/sendInteractive.js';
import { groqChat } from '../../lib/groqChat.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    const { client, m, text } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

    if (!text) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, `${legacyCard(`CODEGEN`, `Example usage:
.codegen Function to calculate triangle area|Python`)}`);
    }

    let [prompt, language] = text.split("|").map(v => v.trim());

    if (!prompt || !language) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, `${legacyCard(`ERROR`, `Invalid format!
Use the format: .codegen <prompt>|<language>
Example: .codegen Check for prime number|JavaScript`)}`);
    }

    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
    try {
        const { reply: data } = await groqChat({
            messages: [
                { role: 'system', content: `You are a code generator. Reply with ONLY the ${language} code for the request, no explanation, no markdown fences.` },
                { role: 'user', content: prompt }
            ],
            temperature: 0.3,
            max_tokens: 2048
        });

        if (!data || typeof data !== "string") {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`ERROR`, `Failed to retrieve code from API.`)}`);
        }

        await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
        sendInteractive(client, m, `${legacyCard(`CODEGEN (${language})`, ``)}` + "```" + language.toLowerCase() + "\n" + data.trim() + "\n```" + ``);

    } catch (error) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
        console.error(error);
        sendInteractive(client, m, `${legacyCard(`ERROR`, `An error occurred while processing your request.`)}`);
    }
};