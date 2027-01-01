import { sendInteractive } from '../../lib/sendInteractive.js';
import { xvSearch } from '../../lib/xvideos.js';
import { legacyCard } from '../../lib/brand.js';

const box = (body) => `${legacyCard('', `${body}`)}`;

export default {
  name: 'xxs',
  aliases: [],
  description: 'Search Xvideos',
  run: async (context) => {
    const { client, m, text } = context;
    const query = String(text || '').trim();
    if (!query) {
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      return sendInteractive(client, m, box('Give me a search word.\nExample: .xxs query'));
    }
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } }).catch(() => {});
    try {
      const results = await xvSearch(query, 10);
      if (!results.length) {
        await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
        return sendInteractive(client, m, box(`No results for "${query}".`));
      }
      const lines = results.map((r, i) =>
        `*${i + 1}.* ${r.title}${r.duration ? ` (${r.duration})` : ''}\n${r.url}`);
      await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
      return sendInteractive(client, m, box(`${lines.join('\n\n')}\n\nDownload: .xx <link>`));
    } catch (e) {
      console.error('xxs error:', e);
      await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
      return sendInteractive(client, m, box('Search failed. Try again later.'));
    }
  }
};
