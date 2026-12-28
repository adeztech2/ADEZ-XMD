import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveLeague, leagueHelp, getFixtures, formatMatch } from '../../lib/sportsApi.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'fixtures',
    aliases: ['fixture', 'upcoming', 'nextmatches'],
    description: 'Upcoming fixtures for a league',
    run: async (context) => {
        const { client, m, text } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        try {
            const league = resolveLeague((text || '').trim());
            if (!league) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, `${legacyCard(`FIXTURES`, `Unknown league. Try one of these:
${leagueHelp()}
Example: .fixtures kpl`)}`);
            }

            const matches = await getFixtures(league);
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            if (!matches.length) {
                return sendInteractive(client, m, `${legacyCard(`FIXTURES`, `No upcoming ${league.name} fixtures found.`)}`);
            }

            let body = `${league.name}

`;
            matches.slice(0, 12).forEach(mt => { body += `${formatMatch(mt)}
`; });
            return sendInteractive(client, m, `${legacyCard(`FIXTURES`, `${body}━━━━━━━━━━`)}`);
        } catch (err) {
            console.error('Fixtures error:', err.message);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`FIXTURES`, `Fixtures are unreachable right now.
Try again in a bit.`)}`);
        }
    }
};
