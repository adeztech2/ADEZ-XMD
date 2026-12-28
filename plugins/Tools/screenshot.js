import { sendInteractive } from '../../lib/sendInteractive.js';
import { legacyCard } from '../../lib/brand.js';

export default async (context) => {

const { client, m, text, botname } = context;
await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

try {
let cap = `${legacyCard(`SCREENSHOT`, `Screenshot by ${botname}`)}`

if (!text) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m, `${legacyCard(`USAGE`, `Provide a website link to screenshot.`)}`)
}

const url = /^https?:\/\//i.test(text) ? text : `https://${text}`;
const image = `https://image.thum.io/get/fullpage/${url}`

await client.sendMessage(m.chat, { image: { url: image }, caption: cap});

} catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});

sendInteractive(client, m, `${legacyCard(`ERROR`, `Screenshot failed. Check the link and try again.`)}`)

}

}
