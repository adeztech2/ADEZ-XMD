import { sendInteractive } from '../../lib/sendInteractive.js';
import { legacyCard } from '../../lib/brand.js';

export default async (context) => {
  const { client, m } = context;
        await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });

  const message = `${legacyCard(`SUPPORT LINKs`, `*Owner*
https:

*Channel Link*
https:

*Group*
https:

*Memes*
Memes supported — use .meme or .memes for a random meme.`)}`;

  try {
    await client.sendMessage(m.chat, { react: { text: '⌛', key: m.reactKey } });
    await client.sendMessage(
      m.chat,
      { text: message }
    );
  } catch (error) {
    await client.sendMessage(m.chat, { react: { text: '❌', key: m.reactKey } }).catch(() => {});
    console.error("Support command error:", error);
    await sendInteractive(client, m, `${legacyCard(`ERROR`, `Failed to send support links.
Try again later.`)}`);
  }
};
