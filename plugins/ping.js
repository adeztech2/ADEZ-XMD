import { config } from '../config.js';
export default {
  name: 'ping', category: 'Main', description: 'Check bot response speed', permission: 'user',
  async execute({ sock, jid, msg, commands }) {
    const start = Date.now();
    const sent = await sock.sendMessage(jid, { text: '🏓 Pinging...' }, { quoted: msg });
    const ms = Date.now() - start;
    const up = Math.floor(process.uptime());
    const text = `╭───〔 *${config.botName}* 〕──┈\n│🏓 *PONG!*\n│⚡ Speed: ${ms}ms\n│⏱️ Uptime: ${Math.floor(up / 3600)}h ${Math.floor(up % 3600 / 60)}m ${up % 60}s\n│📋 Commands: ${new Set(commands.values()).size}\n╰────────────────┈⊷`;
    try {
      await sock.sendMessage(jid, { text, edit: sent.key });
    } catch {
      await sock.sendMessage(jid, { text }, { quoted: msg });
    }
  },
};
