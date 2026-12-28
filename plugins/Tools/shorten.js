import axios from 'axios';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'shorten',
    aliases: ['shorturl', 'shrinkurl'],
    description: 'Shorten a URL',
    run: async (context) => {
        const { client, m, text } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        const url = (text || '').trim();
        if (!url || !url.startsWith('http')) {
            return sendInteractive(client, m, `${legacyCard(`URL SHORTENER`, `
Give me a valid URL to shorten.
Usage: .shorten https://example.com/very/long/url`)}`);
        }
        try {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
            const res = await axios.get(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(url)}`, { timeout: 8000 });
            const short = res.data;
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            return sendInteractive(client, m, `${legacyCard(`URL SHORTENER`, `
🔗 Original: ${url.slice(0,60)}${url.length>60?'...':''}
✅ Shortened: ${short}`)}`);
        } catch {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
            return sendInteractive(client, m, `${legacyCard(`URL SHORTENER`, `
Couldn't shorten that. It stays long.`)}`);
        }
    }
};
