import wiki from 'wikipedia';
import { sendInteractive } from '../../lib/sendInteractive.js';
import { legacyCard } from '../../lib/brand.js';

export default async (context) => {

const { client, m, text } = context;
await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

        try {
            if (!text) {
                await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
                return sendInteractive(client, m, `${legacyCard(`USAGE`, `Provide a term to search.
Example: What is JavaScript`)}`)
            }
            const con = await wiki.summary(text);
            const texa = `${legacyCard(`WIKIPEDIA`, `Title: ${con.title}
Desc: ${con.description}

Summary: ${con.extract}

URL: ${con.content_urls.mobile.page}`)}`
            sendInteractive(client, m, texa)
        } catch (err) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            console.log(err)
            return sendInteractive(client, m, `${legacyCard(`WIKI`, `Got 404. Couldn't find anything, try harder.`)}`)
        }
    }
