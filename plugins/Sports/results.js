import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveLeague, leagueHelp, getResults, formatMatch } from '../../lib/sportsApi.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'results',
    aliases: ['result', 'lastresults'],
    description: 'Recent results for a league',
    run: async (context) => {
        const { client, m, text } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        try {
            const league = resolveLeague((text || '').trim());
            if (!league) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, `${legacyCard(`RESULTS`, `Unknown league. Try one of these:
${leagueHelp()}
Example: .results laliga`)}`);
            }

            const matches = await getResults(league);
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            if (!matches.length) {
                return sendInteractive(client, m, `${legacyCard(`RESULTS`, `No recent ${league.name} results found.`)}`);
            }

            let body = `${league.name}

`;
            matches.slice(0, 12).forEach(mt => { body += `${formatMatch(mt)}
`; });
            return sendInteractive(client, m, `${legacyCard(`RESULTS`, `${body}━━━━━━━━━━`)}`);
        } catch (err) {
            console.error('Results error:', err.message);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`RESULTS`, `Results are unreachable right now.
Try again in a bit.`)}`);
        }
    }
};
