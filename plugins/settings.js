import { config } from '../config.js';
import { settings } from '../lib/settings.js';
import { botPicture } from '../lib/buttons.js';

const AUTO = ['autoview', 'autoreact', 'autoread', 'autotyping',
  'autorecording', 'alwaysonline', 'anticall', 'chatbot'];

export default {
  name: 'settings', category: 'Main', permission: 'owner',
  description: 'Show bot settings',
  async execute({ sock, jid, msg }) {
    const text = [
      '⚙️ *Bot Settings*',
      `🤖 Name: ${config.botName}`,
      `🔣 Prefix: ${config.prefix}`,
      `🌐 Mode: ${config.mode}`,
      `👨‍💻 Owner: ${config.ownerName} (${config.ownerNumber})`,
      `🖼️ Picture: ${settings.get('botPic') ? 'custom' : 'default'}`,
      `🗄️ Storage: ${settings.usingSupabase ? 'Supabase' : 'file (set SUPABASE_URL + SUPABASE_KEY)'}`,
      '',
      '*Auto features*',
      ...AUTO.map((k) => `${settings.get(k, false) ? '✅' : '❌'} ${k}: ${settings.get(k, false) ? 'ON' : 'OFF'}`),
    ].join('\n');
    const picture = botPicture();
    if (picture) {
      try { return await sock.sendMessage(jid, { image: picture, caption: text }, { quoted: msg }); }
      catch { /* text fallback */ }
    }
    return sock.sendMessage(jid, { text }, { quoted: msg });
  },
};
