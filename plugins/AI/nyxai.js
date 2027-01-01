import { nyxAI } from '../../lib/nyx.js';
export default {
  name: 'nyxai',
  aliases: ['nyx', 'askai'],
  description: 'AI chat via Nyx APIs',
  run: async (context) => {
    const { client, m, text, prefix } = context;
    if (!text) return client.sendMessage(m.chat, { text: `❌ Usage: ${prefix}nyxai your question` }, { quoted: m });
    try {
      const reply = await nyxAI(text);
      await client.sendMessage(m.chat, { text: reply || '❌ Empty AI reply' }, { quoted: m });
    } catch (e) {
      await client.sendMessage(m.chat, { text: `❌ AI failed: ${e.message}` }, { quoted: m });
    }
  }
};
