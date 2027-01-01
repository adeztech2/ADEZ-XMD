import ownerMiddleware from '../../utils/botUtil/Ownermiddleware.js';
import { sendInteractive } from '../../lib/sendInteractive.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
    await ownerMiddleware(context, async () => {
        const { client, m, text, participants, pushname } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

if (!text) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, `${legacyCard(`BROADCAST`, `
Provide a broadcast message!`)}`);
}
if (!m.isGroup) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, `${legacyCard(`BROADCAST`, `
This command is meant for groups.`)}`);
}

let getGroups = await client.groupFetchAllParticipating()
         let groups = Object.entries(getGroups)
             .slice(0)
             .map(entry => entry[1])
         let res = groups.map(v => v.id)

await sendInteractive(client, m, `${legacyCard(`BROADCAST`, `Sending broadcast message...`)}`)

for (let i of res) {

let txt = `${legacyCard(`BROADCAST`, `Message: ${text}

Written by: ${pushname}`)}`

await client.sendMessage(i, {
                 image: {
                     url: "https://qu.ax/XxQwp.jpg"
                 }, mentions: participants.map(a => a.id),
                 caption: `${txt}`
             })
// pace the loop: back-to-back sends to every group are a WhatsApp
// rate-limit / ban vector; 1.5s per group keeps the same feature
await new Promise(r => setTimeout(r, 1500));
         }
await sendInteractive(client, m, `${legacyCard(`DONE`, `Message sent across all groups.`)}`);
})

}
