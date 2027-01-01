import { sendInteractive } from '../../lib/sendInteractive.js';
import { searchWeb } from '../../lib/googleImages.js';

import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  const { client, m, text } = context;
  await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

  if (!text) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    return sendInteractive(client, m,
      legacyCard(`USAGE`, `🚫 Please provide a search term!
Example: .google What is treason`)
    );
  }

  try {
    const items = await searchWeb(text, 5);

    let tex = "";
    tex += legacyCard(`GOOGLE SEARCH`, ``);
    tex += "🔍 Search Term: " + text + "\n";

    for (let i = 0; i < items.length; i++) {
      tex += "Result " + (i + 1) + "\n";
      tex += "🪧 Title: " + items[i].title + "\n";
      tex += "📝 Description: " + (items[i].snippet || '-') + "\n";
      tex += "🌐 Link: " + items[i].link + "\n";
    }
    tex += '';

    await client.sendMessage(m.chat, { react: { text: '✅', key: m.reactKey } }).catch(() => {});
    sendInteractive(client, m, tex);
  } catch (e) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    sendInteractive(client, m,
      legacyCard(`ERROR`, `❌ An error occurred: `) + e.message + ''
    );
  }
};
