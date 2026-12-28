import { sendInteractive } from '../../lib/sendInteractive.js';
import { legacyCard } from '../../lib/brand.js';

const MORE = String.fromCharCode(8206);
const READ_MORE = MORE.repeat(4001);

export default {
    name: 'readmore',
    alias: ['spoiler', 'hidetext', 'blur'],
    description: 'Hide text behind a read more button',
    run: async (context) => {
        const { client, m, text, prefix } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
        if (!text) {
            await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
            return sendInteractive(client, m, `${legacyCard(`READ MORE`, `Usage: ${prefix}readmore visible text|hidden text
The text after | will be hidden.`)}`);
        }
        const parts = text.split('|');
        const visible = parts[0] || '';
        const hidden = parts[1] || '';
        await client.sendMessage(m.chat, { text: visible + READ_MORE + hidden });
    }
};
