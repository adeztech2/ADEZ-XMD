import fetch from 'node-fetch';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'npm',
    aliases: ['npmsearch', 'npmjs'],
    description: 'Search for NPM packages',
    run: async (context) => {
        const { client, m, text } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        try {
            const query = (text || '').trim();
            if (!query) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, `${legacyCard(`NPM`, `Give me a package name, you useless human.`)}`);
            }

            await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

            const response = await fetch(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(query)}&size=5`, {
                headers: { 'User-Agent': 'Mozilla/5.0' }
            });
            const data = await response.json();

            const objects = data?.objects || [];
            if (objects.length === 0) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
                return sendInteractive(client, m, `No packages found for "${query}".
Your search skills are as bad as your life choices.`);
            }

            let resultText = `${legacyCard(`NPM SEARCH`, ``)}`;

            objects.forEach((obj, index) => {
                const pkg = obj.package;
                resultText += `${index + 1}. ${pkg.name} v${pkg.version}
`;
                if (pkg.description) resultText += `  ${pkg.description.slice(0, 60)}
`;
                resultText += `  npmjs.com/package/${pkg.name}

`;
            });

            if (data.total > 5) {
                resultText += `...and ${data.total - 5} more results
`;
            }

            resultText += '';

            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } });
            await sendInteractive(client, m, resultText);

        } catch (error) {
            console.error('NPM search error:', error);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } });
            await sendInteractive(client, m, `${legacyCard(`NPM ERROR`, `NPM search failed. ${error.message}`)}`);
        }
    }
};
