import middleware from '../../utils/botUtil/middleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    await middleware(context, async () => {
        const { client, m } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

const response = await client.groupRequestParticipantsList(m.chat);

if (response.length === 0) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return m.reply(`${legacyCard(`REQUESTS`, `There are no pending join requests.`)}`);
}

let jids = '';

response.forEach((participant, index) => {
    jids +='+' + participant.jid.split('@')[0];
    if (index < response.length - 1) {
        jids += '\n';
    }
});

 sendInteractive(client, m, `${legacyCard(`PENDING REQUESTS`, `${jids}

Use .approve-all or .reject-all
for everyone, .approve <code>
e.g. .approve 254 for one country,
or .approverandom <amount>
e.g. .approverandom 300 random ones.`)}`);

})

}
