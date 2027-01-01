import axios from 'axios';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'country',
    aliases: ['countryinfo', 'nation', 'flag'],
    description: 'Get information about a country',
    run: async (context) => {
        const { client, m, text } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        const query = (text || '').trim();
        if (!query) {
            return sendInteractive(client, m, `${legacyCard(`COUNTRY INғO`, `
Usage: .country Kenya`)}`);
        }
        try {
            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
            const res = await axios.get(`https://restcountries.com/v3.1/name/${encodeURIComponent(query)}?fullText=true`, { timeout: 8000 });
            const c = res.data?.[0];
            if (!c) throw new Error('not found');
            const name = c.name?.common || query;
            const official = c.name?.official || '';
            const capital = (c.capital || ['?'])[0];
            const region = c.region || '?';
            const sub = c.subregion || '';
            const pop = (c.population || 0).toLocaleString();
            const currencies = Object.values(c.currencies || {}).map(cu => `${cu.name} (${cu.symbol || '?'})`).join(', ') || '?';
            const langs = Object.values(c.languages || {}).join(', ') || '?';
            const flag = c.flag || '';
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            return sendInteractive(client, m, `${legacyCard(`COUNTRY INғO`, `
${flag} ${name}
📋 Official: ${official}
🏙️ Capital: ${capital}
🌍 Region: ${region}${sub ? ' / ' + sub : ''}
👥 Population: ${pop}
💰 Currency: ${currencies}
🗣️ Language(s): ${langs}`)}`);
        } catch {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
            return sendInteractive(client, m, `${legacyCard(`COUNTRY INғO`, `
Country not found. Did you make it up?`)}`);
        }
    }
};
