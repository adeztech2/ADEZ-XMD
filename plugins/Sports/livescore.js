import { sendInteractive } from '../../lib/sendInteractive.js';
import { resolveLeague, leagueHelp, getScoreboard, getFixtures, formatMatch } from '../../lib/sportsApi.js';

import { legacyCard } from '../../lib/brand.js';

export default {
    name: 'livescore',
    aliases: ['scores', 'score', 'live'],
    description: 'Live scores and today\'s matches for a league',
    run: async (context) => {
        const { client, m, text } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        try {
            const league = resolveLeague((text || '').trim());
            if (!league) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, `${legacyCard(`LIVE SCORE`, `Unknown league. Try one of these:
${leagueHelp()}
Example: .livescore epl`)}`);
            }

            const matches = await getScoreboard(league);
            if (!matches.length) {
                const next = await getFixtures(league);
                await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
                let body = `No ${league.name} matches today.
`;
                if (next.length) {
                    body += `Next up:
`;
                    next.slice(0, 5).forEach(mt => { body += `${formatMatch(mt)}
`; });
                }
                return sendInteractive(client, m, `${legacyCard(`LIVE SCORE`, `${body}━━━━━━━━━━`)}`);
            }

            const order = { in: 0, pre: 1, post: 2 };
            matches.sort((a, b) => (order[a.state] ?? 1) - (order[b.state] ?? 1));
            let body = `${league.name}

`;
            matches.slice(0, 15).forEach(mt => { body += `${formatMatch(mt)}
`; });
            await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`LIVE SCORE`, `${body}━━━━━━━━━━`)}`);
        } catch (err) {
            console.error('LiveScore error:', err.message);
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`LIVE SCORE`, `Scores are unreachable right now.
Try again in a bit.`)}`);
        }
    }
};
